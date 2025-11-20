import type { FastifyInstance } from 'fastify'
import type { Report, ReportMeta, Assignment, Action } from '../types/index.js'

// Mock image processing function (in a real app, this would be more complex)
const processImage = async (file: any): Promise<string> => {
  // Simulate image upload to a storage service
  return `https://example.com/uploads/${Date.now()}_${Math.random().toString(36).substr(2, 9)}.jpg`
}

export const reportRoutes = async (app: FastifyInstance) => {
  // Create a new report
  app.post('/reports', async (request, reply) => {
    try {
      const { category, description, lat, lon, media_files } = request.body as any
      const user = request.user as any // Assumed to be set by auth middleware
      
      // Validate required fields
      if (!category || !description || !lat || !lon) {
        return reply.status(400).send({ error: 'Missing required fields' })
      }
      
      // Process media files (if any)
      let mediaUrls: string[] = []
      if (media_files && Array.isArray(media_files)) {
        const uploadPromises = media_files.map((file: any) => processImage(file))
        mediaUrls = await Promise.all(uploadPromises)
      }
      
      // Create the report
      const reportData: Omit<Report, '_id' | '_rev' | 'created_at' | 'updated_at'> = {
        user_id: user.id,
        category,
        description,
        lat,
        lon,
        media_urls: mediaUrls,
        status: 'submitted'
      }
      
      const report = await (app as any).db.createReport(reportData)
      
      // Emit WebSocket event for real-time updates
      (app as any).io.emit('new_report', report)
      
      return { success: true, data: report }
    } catch (error) {
      app.log.error('Error creating report:', error)
      return reply.status(500).send({ error: 'Failed to create report' })
    }
  })

  // Get all reports with filters
  app.get('/reports', async (request, reply) => {
    try {
      const { status, category, lat, lon, radius } = request.query as any
      
      const filters = {
        status,
        category,
        lat: lat ? parseFloat(lat) : undefined,
        lon: lon ? parseFloat(lon) : undefined,
        radius: radius ? parseFloat(radius) : undefined
      }
      
      const reports = await (app as any).db.getReports(filters)
      
      // Get metadata for each report
      const reportsWithMeta = await Promise.all(
        reports.map(async (report: Report) => {
          const meta = await (app as any).db.getReportMeta(report._id)
          return { ...report, meta }
        })
      )
      
      return { success: true, data: reportsWithMeta }
    } catch (error) {
      app.log.error('Error fetching reports:', error)
      return reply.status(500).send({ error: 'Failed to fetch reports' })
    }
  })

  // Get a single report by ID
  app.get('/reports/:id', async (request, reply) => {
    try {
      const { id } = request.params as any
      
      const report = await (app as any).db.getReportById(id)
      if (!report) {
        return reply.status(404).send({ error: 'Report not found' })
      }
      
      const meta = await (app as any).db.getReportMeta(id)
      
      return { success: true, data: { ...report, meta } }
    } catch (error) {
      app.log.error('Error fetching report:', error)
      return reply.status(500).send({ error: 'Failed to fetch report' })
    }
  })

  // Verify a report (admin only)
  app.post('/reports/:id/verify', async (request, reply) => {
    try {
      const { id } = request.params as any
      const { verified, reason } = request.body as any
      const user = request.user as any
      
      // Check if user is admin or government engineer
      if (user.role !== 'admin' && user.role !== 'government_engineer') {
        return reply.status(403).send({ error: 'Unauthorized' })
      }
      
      // Update report status
      const report = await (app as any).db.updateReport(id, {
        status: verified ? 'verified' : 'submitted'
      })
      
      if (!report) {
        return reply.status(404).send({ error: 'Report not found' })
      }
      
      // Log the verification action
      await (app as any).db.createAction({
        report_id: id,
        admin_id: user.id,
        action_type: verified ? 'verify' : 'reject_verification',
        notes: reason || '',
        media_urls: [],
        timestamp: new Date().toISOString()
      })
      
      // Emit WebSocket event
      (app as any).io.emit('report_updated', report)
      
      return { success: true, data: report }
    } catch (error) {
      app.log.error('Error verifying report:', error)
      return reply.status(500).send({ error: 'Failed to verify report' })
    }
  })

  // Mark a report as spam (admin only)
  app.post('/reports/:id/spam', async (request, reply) => {
    try {
      const { id } = request.params as any
      const user = request.user as any
      
      // Check if user is admin or government engineer
      if (user.role !== 'admin' && user.role !== 'government_engineer') {
        return reply.status(403).send({ error: 'Unauthorized' })
      }
      
      // Update report
      const report = await (app as any).db.updateReport(id, {
        status: 'resolved',
        duplicate: true
      })
      
      if (!report) {
        return reply.status(404).send({ error: 'Report not found' })
      }
      
      // Log the spam action
      await (app as any).db.createAction({
        report_id: id,
        admin_id: user.id,
        action_type: 'mark_spam',
        notes: request.body?.reason || '',
        media_urls: [],
        timestamp: new Date().toISOString()
      })
      
      return { success: true, data: report }
    } catch (error) {
      app.log.error('Error marking report as spam:', error)
      return reply.status(500).send({ error: 'Failed to mark report as spam' })
    }
  })

  // Assign a report to a team (admin only)
  app.post('/reports/:id/assign', async (request, reply) => {
    try {
      const { id } = request.params as any
      const { assigned_to, eta } = request.body as any
      const user = request.user as any
      
      // Check if user is admin or government engineer
      if (user.role !== 'admin' && user.role !== 'government_engineer') {
        return reply.status(403).send({ error: 'Unauthorized' })
      }
      
      // Create assignment
      const assignment: Omit<Assignment, '_id' | '_rev'> = {
        report_id: id,
        assigned_to,
        assigned_by: user.id,
        eta,
        status_log: [{
          status: 'assigned',
          timestamp: new Date().toISOString()
        }]
      }
      
      const newAssignment = await (app as any).db.createAssignment(assignment)
      
      // Emit WebSocket event
      (app as any).io.emit('report_assigned', { report_id: id, assignment: newAssignment })
      
      return { success: true, data: newAssignment }
    } catch (error) {
      app.log.error('Error assigning report:', error)
      return reply.status(500).send({ error: 'Failed to assign report' })
    }
  })

  // Add an action to a report (admin only)
  app.post('/reports/:id/action', async (request, reply) => {
    try {
      const { id } = request.params as any
      const { action_type, notes, media_files, status } = request.body as any
      const user = request.user as any
      
      // Check if user is admin or government engineer
      if (user.role !== 'admin' && user.role !== 'government_engineer') {
        return reply.status(403).send({ error: 'Unauthorized' })
      }
      
      // Process media files (if any)
      let mediaUrls: string[] = []
      if (media_files && Array.isArray(media_files)) {
        const uploadPromises = media_files.map((file: any) => processImage(file))
        mediaUrls = await Promise.all(uploadPromises)
      }
      
      // Create action
      const action: Omit<Action, '_id' | '_rev'> = {
        report_id: id,
        admin_id: user.id,
        action_type,
        notes,
        media_urls: mediaUrls,
        timestamp: new Date().toISOString()
      }
      
      const newAction = await (app as any).db.createAction(action)
      
      // Update report status if provided
      if (status) {
        await (app as any).db.updateReport(id, { status })
      }
      
      // Emit WebSocket event
      (app as any).io.emit('report_action', newAction)
      
      return { success: true, data: newAction }
    } catch (error) {
      app.log.error('Error adding action to report:', error)
      return reply.status(500).send({ error: 'Failed to add action' })
    }
  })

  // Upvote/verify a report (citizen)
  app.post('/reports/:id/upvote', async (request, reply) => {
    try {
      const { id } = request.params as any
      const user = request.user as any
      
      // Get current meta
      const meta = await (app as any).db.getReportMeta(id)
      if (!meta) {
        return reply.status(404).send({ error: 'Report metadata not found' })
      }
      
      // Update verified_by_crowd count
      const updatedMeta = await (app as any).db.updateReportMeta(id, {
        verified_by_crowd: (meta.verified_by_crowd || 0) + 1
      })
      
      return { success: true, data: updatedMeta }
    } catch (error) {
      app.log.error('Error upvoting report:', error)
      return reply.status(500).send({ error: 'Failed to upvote report' })
    }
  })
}
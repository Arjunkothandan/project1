import type { FastifyInstance } from 'fastify'
import type { Sensor, Alert } from '../types/index.js'

export const sensorRoutes = async (app: FastifyInstance) => {
  // Get all sensors
  app.get('/sensors', async (request, reply) => {
    try {
      const sensors = await (app as any).db.getSensors()
      return { success: true, data: sensors }
    } catch (error) {
      app.log.error('Error fetching sensors:', error)
      return reply.status(500).send({ error: 'Failed to fetch sensors' })
    }
  })

  // Get sensor by ID
  app.get('/sensors/:id', async (request, reply) => {
    try {
      const { id } = request.params as any
      
      const sensor = await (app as any).db.getSensorById(id)
      if (!sensor) {
        return reply.status(404).send({ error: 'Sensor not found' })
      }
      
      return { success: true, data: sensor }
    } catch (error) {
      app.log.error('Error fetching sensor:', error)
      return reply.status(500).send({ error: 'Failed to fetch sensor' })
    }
  })

  // Add a sensor reading (typically called by IoT devices)
  app.post('/sensors/:id/readings', async (request, reply) => {
    try {
      const { id } = request.params as any
      const { value } = request.body as any
      
      if (typeof value !== 'number') {
        return reply.status(400).send({ error: 'Invalid reading value' })
      }
      
      const reading = await (app as any).db.addSensorReading(id, value)
      
      // Check if reading triggers an alert
      await checkSensorThresholds(id, value, app)
      
      // Emit WebSocket event for real-time updates
      (app as any).io.emit('sensor_reading', reading)
      
      return { success: true, data: reading }
    } catch (error) {
      app.log.error('Error adding sensor reading:', error)
      return reply.status(500).send({ error: 'Failed to add sensor reading' })
    }
  })

  // Broadcast an alert (government only)
  app.post('/alerts/broadcast', async (request, reply) => {
    try {
      const { title, message, target_region } = request.body as any
      const user = request.user as any
      
      // Check if user is government
      if (user.role !== 'government_engineer') {
        return reply.status(403).send({ error: 'Unauthorized' })
      }
      
      const broadcastData = {
        title,
        message,
        target_region,
        sent_by: user.id,
        timestamp: new Date().toISOString()
      }
      
      // Emit WebSocket event for real-time alerts
      (app as any).io.emit('government_broadcast', broadcastData)
      
      // In a real app, you might also send SMS or push notifications here
      
      // Log the broadcast
      (app as any).db.logAudit(
        user.id,
        'broadcast_alert',
        `Broadcast alert: ${title} to ${target_region || 'all regions'}`
      )
      
      return { success: true, data: broadcastData }
    } catch (error) {
      app.log.error('Error broadcasting alert:', error)
      return reply.status(500).send({ error: 'Failed to broadcast alert' })
    }
  })

  // Get analytics summary (government and admin)
  app.get('/analytics/summary', async (request, reply) => {
    try {
      const user = request.user as any
      
      // Check if user has permission
      if (user.role !== 'admin' && user.role !== 'government_engineer') {
        return reply.status(403).send({ error: 'Unauthorized' })
      }
      
      // Get all reports for analytics
      const allReports = await (app as any).db.getReports()
      const activeReports = allReports.filter((r: any) => r.status !== 'resolved')
      
      // Calculate summary statistics
      const byCategory = activeReports.reduce((acc: any, report: any) => {
        acc[report.category] = (acc[report.category] || 0) + 1
        return acc
      }, {})
      
      // Calculate average resolution time (for resolved reports)
      const resolvedReports = allReports.filter((r: any) => r.status === 'resolved')
      let avgResolutionTime = 0
      if (resolvedReports.length > 0) {
        const totalTime = resolvedReports.reduce((sum: number, report: any) => {
          const createdAt = new Date(report.created_at).getTime()
          const updatedAt = new Date(report.updated_at).getTime()
          return sum + (updatedAt - createdAt)
        }, 0)
        avgResolutionTime = totalTime / resolvedReports.length / (1000 * 60 * 60) // Convert to hours
      }
      
      // Get sensors data for analytics
      const sensors = await (app as any).db.getSensors()
      
      const summary = {
        total_reports: allReports.length,
        active_reports: activeReports.length,
        resolved_reports: resolvedReports.length,
        reports_by_category: byCategory,
        avg_resolution_time_hours: parseFloat(avgResolutionTime.toFixed(2)),
        total_sensors: sensors.length
      }
      
      return { success: true, data: summary }
    } catch (error) {
      app.log.error('Error fetching analytics:', error)
      return reply.status(500).send({ error: 'Failed to fetch analytics' })
    }
  })
}

// Helper function to check sensor thresholds and create alerts
async function checkSensorThresholds(sensorId: string, value: number, app: FastifyInstance) {
  try {
    const sensor = await (app as any).db.getSensorById(sensorId)
    if (!sensor) return
    
    // Define threshold rules for different sensor types
    const thresholds: Record<string, { high: number; critical: number }> = {
      water_level: { high: 2.0, critical: 3.0 }, // meters
      rainfall: { high: 50, critical: 100 }, // mm/hour
      aqi: { high: 150, critical: 200 } // AQI index
    }
    
    const threshold = thresholds[sensor.type]
    if (!threshold) return
    
    // Determine severity
    let severity: 'high' | 'critical' | null = null
    let message = ''
    
    if (value >= threshold.critical) {
      severity = 'critical'
      message = `Critical ${sensor.type} reading: ${value}`
    } else if (value >= threshold.high) {
      severity = 'high'
      message = `High ${sensor.type} reading: ${value}`
    }
    
    // Create alert if threshold is exceeded
    if (severity) {
      const alertData: Omit<Alert, '_id' | '_rev'> = {
        asset_id: sensorId,
        village_id: 'village1', // In a real app, this would be based on sensor location
        type: `${sensor.type}_exceeded`,
        severity,
        title: `${severity.charAt(0).toUpperCase() + severity.slice(1)} Sensor Alert`,
        description: message,
        triggered_at: new Date().toISOString(),
        status: 'active'
      }
      
      const alert = await (app as any).db.createAlert(alertData)
      
      // Emit WebSocket event for the alert
      (app as any).io.emit('sensor_alert', alert)
      
      // In a real app, you might also send notifications to relevant personnel here
    }
  } catch (error) {
    app.log.error('Error checking sensor thresholds:', error)
  }
}
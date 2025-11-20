// Simple in-memory database service for development
import type { Asset, TelemetryData, Alert, User, Report, ReportMeta, Assignment, Action, Sensor, SensorReading, AuditLog } from '../types/index.js'

export class InMemoryDatabaseService {
  private assets: Map<string, Asset> = new Map()
  private telemetry: Map<string, TelemetryData[]> = new Map()
  private alerts: Map<string, Alert> = new Map()
  private users: Map<string, User> = new Map()
  private reports: Map<string, Report> = new Map()
  private reportMetas: Map<string, ReportMeta> = new Map()
  private assignments: Map<string, Assignment> = new Map()
  private actions: Map<string, Action> = new Map()
  private sensors: Map<string, Sensor> = new Map()
  private sensorReadings: Map<string, SensorReading[]> = new Map()
  private auditLogs: Map<string, AuditLog> = new Map()

  async initialize() {
    console.log('🗄️  Using in-memory database for development')
    
    // Create demo users
    const demoUsers = [
      {
        id: 'user_1',
        firstName: 'Operator',
        lastName: 'One',
        email: 'operator1@example.com',
        phone: '+919876543210',
        role: 'user' as const,
        village_id: 'village1',
        created_at: new Date().toISOString()
      },
      {
        id: 'user_2',
        firstName: 'GP',
        lastName: 'User',
        email: 'gpuser@example.com',
        phone: '+919876543211',
        role: 'government_engineer' as const,
        village_id: 'village1',
        created_at: new Date().toISOString()
      }
    ]
    
    demoUsers.forEach(user => {
      this.users.set(user.phone, user)
    })
    
    // Create demo assets
    const demoAssets = [
      {
        _id: 'asset_001',
        type: 'pump' as const,
        name: 'Primary Water Pump',
        village_id: 'village1',
        location: { lat: 28.6139, lng: 77.2090 },
        metadata: {
          capacity: 1000,
          installation_date: '2023-01-15',
          manufacturer: 'AquaTech',
          model: 'AT-1000'
        },
        status: 'active' as const,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      },
      {
        _id: 'asset_002',
        type: 'tank' as const,
        name: 'Main Storage Tank',
        village_id: 'village1',
        location: { lat: 28.6159, lng: 77.2110 },
        metadata: {
          capacity: 50000,
          installation_date: '2023-01-10',
          manufacturer: 'TankCorp',
          model: 'TC-50K'
        },
        status: 'active' as const,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }
    ]
    
    demoAssets.forEach(asset => {
      this.assets.set(asset._id, asset)
    })
    
    // Create demo sensors
    const demoSensors = [
      {
        _id: 'sensor_water_001',
        type: 'water_level',
        location: { lat: 28.6145, lng: 77.2105 },
        last_value: 1.2,
        last_timestamp: new Date().toISOString()
      },
      {
        _id: 'sensor_rain_001',
        type: 'rainfall',
        location: { lat: 28.6150, lng: 77.2095 },
        last_value: 0,
        last_timestamp: new Date().toISOString()
      },
      {
        _id: 'sensor_aqi_001',
        type: 'aqi',
        location: { lat: 28.6155, lng: 77.2110 },
        last_value: 85,
        last_timestamp: new Date().toISOString()
      }
    ]

    demoSensors.forEach(sensor => {
      this.sensors.set(sensor._id, sensor)
      this.sensorReadings.set(sensor._id, [])
    })

    // Create demo reports
    const demoReports = [
      {
        _id: 'report_001',
        user_id: 'user_1',
        category: 'water',
        description: 'Pipe leakage near the main square. Water is flowing continuously and causing a puddle.',
        lat: 28.6139,
        lon: 77.2090,
        media_urls: [
          'https://images.unsplash.com/photo-1585082183307-28a5d0c4e734?q=80'
        ],
        status: 'verified',
        created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        updated_at: new Date(Date.now() - 60 * 60 * 1000).toISOString()
      },
      {
        _id: 'report_002',
        user_id: 'user_2',
        category: 'road',
        description: 'Pothole on the main road leading to the market. It\'s causing traffic issues.',
        lat: 28.6150,
        lon: 77.2100,
        media_urls: [
          'https://images.unsplash.com/photo-1571632895525-6917af086d62?q=80'
        ],
        status: 'assigned',
        created_at: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
        updated_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
      },
      {
        _id: 'report_003',
        user_id: 'user_1',
        category: 'waste',
        description: 'Garbage pile near the school is not being collected. It\'s creating a foul smell.',
        lat: 28.6145,
        lon: 77.2105,
        media_urls: [
          'https://images.unsplash.com/photo-1531448189645-a59b47734482?q=80'
        ],
        status: 'submitted',
        created_at: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(),
        updated_at: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString()
      }
    ]

    demoReports.forEach(report => {
      this.reports.set(report._id, report)
      
      // Create report meta
      const reportMeta: ReportMeta = {
        report_id: report._id,
        ai_confidence: 0.85 + Math.random() * 0.15,
        verified_by_crowd: Math.floor(Math.random() * 10),
        priority_score: this.calculatePriorityScore(report)
      }
      this.reportMetas.set(report._id, reportMeta)
    })

    console.log(`✅ Demo data loaded: ${demoUsers.length} users, ${demoAssets.length} assets, ${demoSensors.length} sensors, ${demoReports.length} reports`)
  }

  // Reports methods
  async createReport(report: Omit<Report, '_id' | '_rev' | 'created_at' | 'updated_at'>): Promise<Report> {
    const now = new Date().toISOString()
    const newReport: Report = {
      ...report,
      _id: `report_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      created_at: now,
      updated_at: now
    }
    
    this.reports.set(newReport._id, newReport)
    
    // Create initial report meta
    const reportMeta: ReportMeta = {
      report_id: newReport._id,
      ai_confidence: this.simulateAIConfidence(report.category),
      verified_by_crowd: 0,
      priority_score: this.calculatePriorityScore(newReport)
    }
    this.reportMetas.set(newReport._id, reportMeta)
    
    // Log audit
    this.logAudit(report.user_id, 'create_report', `Created report ${newReport._id}`)
    
    return newReport
  }
  
  async getReports(filters?: { status?: string; category?: string; lat?: number; lon?: number; radius?: number }): Promise<Report[]> {
    let reports = Array.from(this.reports.values())
    
    // Apply filters
    if (filters?.status) {
      reports = reports.filter(r => r.status === filters.status)
    }
    
    if (filters?.category) {
      reports = reports.filter(r => r.category === filters.category)
    }
    
    // Simple geospatial filtering (for demo purposes)
    if (filters?.lat && filters?.lon && filters?.radius) {
      reports = reports.filter(r => {
        const distance = this.calculateDistance(filters.lat, filters.lon, r.lat, r.lon)
        return distance <= filters.radius
      })
    }
    
    return reports
  }
  
  async getReportById(id: string): Promise<Report | null> {
    return this.reports.get(id) || null
  }
  
  async updateReport(id: string, updates: Partial<Report>): Promise<Report | null> {
    const report = this.reports.get(id)
    if (!report) return null
    
    const updatedReport = {
      ...report,
      ...updates,
      updated_at: new Date().toISOString()
    }
    
    this.reports.set(id, updatedReport)
    
    // Log audit
    this.logAudit(updates.assigned_by || 'system', 'update_report', `Updated report ${id}`)
    
    return updatedReport
  }
  
  // ReportMeta methods
  async getReportMeta(reportId: string): Promise<ReportMeta | null> {
    return this.reportMetas.get(reportId) || null
  }
  
  async updateReportMeta(reportId: string, updates: Partial<ReportMeta>): Promise<ReportMeta | null> {
    const meta = this.reportMetas.get(reportId)
    if (!meta) return null
    
    const updatedMeta = { ...meta, ...updates }
    this.reportMetas.set(reportId, updatedMeta)
    return updatedMeta
  }
  
  // Assignments methods
  async createAssignment(assignment: Omit<Assignment, '_id' | '_rev'>): Promise<Assignment> {
    const newAssignment: Assignment = {
      ...assignment,
      _id: `assignment_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    }
    
    this.assignments.set(newAssignment._id, newAssignment)
    
    // Update report status
    const report = this.reports.get(assignment.report_id)
    if (report) {
      await this.updateReport(report._id, { status: 'assigned' })
    }
    
    return newAssignment
  }
  
  // Actions methods
  async createAction(action: Omit<Action, '_id' | '_rev'>): Promise<Action> {
    const newAction: Action = {
      ...action,
      _id: `action_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    }
    
    this.actions.set(newAction._id, newAction)
    return newAction
  }
  
  // Sensors methods
  async getSensors(): Promise<Sensor[]> {
    return Array.from(this.sensors.values())
  }
  
  async getSensorById(id: string): Promise<Sensor | null> {
    return this.sensors.get(id) || null
  }
  
  async addSensorReading(sensorId: string, value: number): Promise<SensorReading> {
    const sensor = this.sensors.get(sensorId)
    if (!sensor) throw new Error('Sensor not found')
    
    const now = new Date().toISOString()
    const reading: SensorReading = {
      _id: `reading_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      sensor_id: sensorId,
      timestamp: now,
      value
    }
    
    // Update sensor's last value
    sensor.last_value = value
    sensor.last_timestamp = now
    this.sensors.set(sensorId, sensor)
    
    // Add to readings history
    const readings = this.sensorReadings.get(sensorId) || []
    readings.push(reading)
    this.sensorReadings.set(sensorId, readings)
    
    return reading
  }
  
  // Helper methods
  private simulateAIConfidence(category: string): number {
    // Simple simulation for demo purposes
    const baseConfidence = 0.7 + Math.random() * 0.3
    return parseFloat(baseConfidence.toFixed(2))
  }
  
  private calculatePriorityScore(report: Report): number {
    // Simple priority calculation for demo
    const categoryWeights: Record<string, number> = {
      flood: 10,
      fire: 10,
      health: 9,
      water: 8,
      road: 7,
      waste: 6,
      pollution: 5
    }
    
    const baseScore = categoryWeights[report.category] || 5
    const randomFactor = 0.8 + Math.random() * 0.4
    
    return parseFloat((baseScore * randomFactor).toFixed(2))
  }
  
  private calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    // Simple distance calculation (not exact, for demo purposes)
    const R = 6371 // Radius of the Earth in km
    const dLat = (lat2 - lat1) * Math.PI / 180
    const dLon = (lon2 - lon1) * Math.PI / 180
    const a = 
      0.5 - Math.cos(dLat)/2 + 
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      (1 - Math.cos(dLon))/2
    return 2 * R * Math.asin(Math.sqrt(a))
  }
  
  private logAudit(actor: string, action: string, details?: string): void {
    const auditLog: AuditLog = {
      _id: `audit_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      actor,
      action,
      details,
      timestamp: new Date().toISOString()
    }
    this.auditLogs.set(auditLog._id, auditLog)
  }
  
  // Assets methods
  async createAsset(asset: Omit<Asset, '_id' | '_rev' | 'created_at' | 'updated_at'>): Promise<Asset> {
    const now = new Date().toISOString()
    const newAsset: Asset = {
      ...asset,
      _id: `asset_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      created_at: now,
      updated_at: now
    }
    
    this.assets.set(newAsset._id, newAsset)
    return newAsset
  }

  async getAssets(villageId?: string): Promise<Asset[]> {
    const allAssets = Array.from(this.assets.values())
    if (villageId) {
      return allAssets.filter(asset => asset.village_id === villageId)
    }
    return allAssets
  }

  async getAsset(id: string): Promise<Asset | null> {
    return this.assets.get(id) || null
  }

  async updateAsset(asset: Asset): Promise<Asset> {
    const updatedAsset = { ...asset, updated_at: new Date().toISOString() }
    this.assets.set(asset._id, updatedAsset)
    return updatedAsset
  }

  // Telemetry methods
  async saveTelemetry(telemetry: Omit<TelemetryData, '_id' | '_rev'>): Promise<TelemetryData> {
    const newTelemetry: TelemetryData = {
      ...telemetry,
      _id: `telemetry_${telemetry.asset_id}_${Date.now()}`
    }
    
    const assetTelemetry = this.telemetry.get(telemetry.asset_id) || []
    assetTelemetry.push(newTelemetry)
    
    // Keep only last 1000 readings per asset
    if (assetTelemetry.length > 1000) {
      assetTelemetry.splice(0, assetTelemetry.length - 1000)
    }
    
    this.telemetry.set(telemetry.asset_id, assetTelemetry)
    return newTelemetry
  }

  async getLatestTelemetry(assetId: string): Promise<TelemetryData | null> {
    const assetTelemetry = this.telemetry.get(assetId) || []
    return assetTelemetry.length > 0 ? assetTelemetry[assetTelemetry.length - 1] : null
  }

  async getTelemetryHistory(assetId: string, limit: number = 100): Promise<TelemetryData[]> {
    const assetTelemetry = this.telemetry.get(assetId) || []
    return assetTelemetry.slice(-limit).reverse()
  }

  // Alerts methods
  async createAlert(alert: Omit<Alert, '_id' | '_rev' | 'triggered_at'>): Promise<Alert> {
    const newAlert: Alert = {
      ...alert,
      _id: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      triggered_at: new Date().toISOString()
    }
    
    this.alerts.set(newAlert._id, newAlert)
    return newAlert
  }

  async getAlerts(status?: string, assetId?: string): Promise<Alert[]> {
    let alerts = Array.from(this.alerts.values())
    
    if (status) {
      alerts = alerts.filter(alert => alert.status === status)
    }
    
    if (assetId) {
      alerts = alerts.filter(alert => alert.asset_id === assetId)
    }
    
    return alerts.sort((a, b) => new Date(b.triggered_at).getTime() - new Date(a.triggered_at).getTime())
  }

  async updateAlert(alert: Alert): Promise<Alert> {
    this.alerts.set(alert._id, alert)
    return alert
  }

  // Users methods
  async createUser(user: Omit<User, 'id' | 'created_at'>): Promise<User> {
    const newUser: User = {
      ...user,
      id: `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      created_at: new Date().toISOString()
    }
    
    this.users.set(newUser.phone!, newUser)
    return newUser
  }

  async getUserByPhone(phone: string): Promise<User | null> {
    return this.users.get(phone) || null
  }
}
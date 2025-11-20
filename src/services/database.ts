import nano from 'nano'
import type { Asset, TelemetryData, Alert, OMChecklist, WaterQualityLog, User } from '../types/index.js'

export class DatabaseService {
  private client: nano.ServerScope
  private assetsDb: nano.DocumentScope<Asset>
  private telemetryDb: nano.DocumentScope<TelemetryData>
  private alertsDb: nano.DocumentScope<Alert>
  private checklistsDb: nano.DocumentScope<OMChecklist>
  private qualityLogsDb: nano.DocumentScope<WaterQualityLog>
  private usersDb: nano.DocumentScope<User>

  constructor() {
    const couchdbUrl = process.env.COUCHDB_URL || 'http://admin:password@localhost:5984'
    this.client = nano(couchdbUrl)
  }

  async initialize() {
    try {
      // Initialize databases
      await this.createDatabaseIfNotExists('rural_water_assets')
      await this.createDatabaseIfNotExists('rural_water_telemetry')
      await this.createDatabaseIfNotExists('rural_water_alerts')
      await this.createDatabaseIfNotExists('rural_water_checklists')
      await this.createDatabaseIfNotExists('rural_water_quality_logs')
      await this.createDatabaseIfNotExists('rural_water_users')

      // Set up database references
      this.assetsDb = this.client.use('rural_water_assets')
      this.telemetryDb = this.client.use('rural_water_telemetry')
      this.alertsDb = this.client.use('rural_water_alerts')
      this.checklistsDb = this.client.use('rural_water_checklists')
      this.qualityLogsDb = this.client.use('rural_water_quality_logs')
      this.usersDb = this.client.use('rural_water_users')

      // Create design documents for common views
      await this.createDesignDocuments()

      console.log('Database service initialized successfully')
    } catch (error) {
      console.error('Failed to initialize database service:', error)
      throw error
    }
  }

  private async createDatabaseIfNotExists(dbName: string) {
    try {
      await this.client.db.create(dbName)
      console.log(`Database ${dbName} created`)
    } catch (error: any) {
      if (error.error === 'file_exists') {
        console.log(`Database ${dbName} already exists`)
      } else {
        throw error
      }
    }
  }

  private async createDesignDocuments() {
    // Assets design document
    try {
      await this.assetsDb.insert({
        _id: '_design/assets',
        views: {
          by_village: {
            map: 'function(doc) { if (doc.village_id) emit(doc.village_id, doc); }'
          },
          by_type: {
            map: 'function(doc) { if (doc.type) emit(doc.type, doc); }'
          },
          by_status: {
            map: 'function(doc) { if (doc.status) emit(doc.status, doc); }'
          }
        }
      } as any)
    } catch (error: any) {
      if (error.error !== 'conflict') throw error
    }

    // Telemetry design document
    try {
      await this.telemetryDb.insert({
        _id: '_design/telemetry',
        views: {
          by_asset: {
            map: 'function(doc) { if (doc.asset_id) emit(doc.asset_id, doc); }'
          },
          by_timestamp: {
            map: 'function(doc) { if (doc.timestamp) emit(doc.timestamp, doc); }'
          },
          latest_by_asset: {
            map: 'function(doc) { if (doc.asset_id && doc.timestamp) emit([doc.asset_id, doc.timestamp], doc); }',
            reduce: '_stats'
          }
        }
      } as any)
    } catch (error: any) {
      if (error.error !== 'conflict') throw error
    }

    // Alerts design document
    try {
      await this.alertsDb.insert({
        _id: '_design/alerts',
        views: {
          by_asset: {
            map: 'function(doc) { if (doc.asset_id) emit(doc.asset_id, doc); }'
          },
          by_status: {
            map: 'function(doc) { if (doc.status) emit(doc.status, doc); }'
          },
          active_alerts: {
            map: 'function(doc) { if (doc.status === "active") emit(doc.triggered_at, doc); }'
          }
        }
      } as any)
    } catch (error: any) {
      if (error.error !== 'conflict') throw error
    }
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
    
    const response = await this.assetsDb.insert(newAsset)
    return { ...newAsset, _rev: response.rev }
  }

  async getAssets(villageId?: string): Promise<Asset[]> {
    if (villageId) {
      const result = await this.assetsDb.view('assets', 'by_village', { key: villageId, include_docs: true })
      return result.rows.map(row => row.doc!)
    } else {
      const result = await this.assetsDb.list({ include_docs: true })
      return result.rows.map(row => row.doc!)
    }
  }

  async getAsset(id: string): Promise<Asset | null> {
    try {
      return await this.assetsDb.get(id)
    } catch (error: any) {
      if (error.error === 'not_found') return null
      throw error
    }
  }

  async updateAsset(asset: Asset): Promise<Asset> {
    const updatedAsset = { ...asset, updated_at: new Date().toISOString() }
    const response = await this.assetsDb.insert(updatedAsset)
    return { ...updatedAsset, _rev: response.rev }
  }

  // Telemetry methods
  async saveTelemetry(telemetry: Omit<TelemetryData, '_id' | '_rev'>): Promise<TelemetryData> {
    const newTelemetry: TelemetryData = {
      ...telemetry,
      _id: `telemetry_${telemetry.asset_id}_${Date.now()}`
    }
    
    const response = await this.telemetryDb.insert(newTelemetry)
    return { ...newTelemetry, _rev: response.rev }
  }

  async getLatestTelemetry(assetId: string): Promise<TelemetryData | null> {
    try {
      const result = await this.telemetryDb.view('telemetry', 'by_asset', {
        key: assetId,
        include_docs: true,
        limit: 1,
        descending: true
      })
      
      return result.rows.length > 0 ? result.rows[0].doc! : null
    } catch (error) {
      console.error('Error getting latest telemetry:', error)
      return null
    }
  }

  async getTelemetryHistory(assetId: string, limit: number = 100): Promise<TelemetryData[]> {
    const result = await this.telemetryDb.view('telemetry', 'by_asset', {
      key: assetId,
      include_docs: true,
      limit,
      descending: true
    })
    
    return result.rows.map(row => row.doc!)
  }

  // Alerts methods
  async createAlert(alert: Omit<Alert, '_id' | '_rev' | 'triggered_at'>): Promise<Alert> {
    const newAlert: Alert = {
      ...alert,
      _id: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      triggered_at: new Date().toISOString()
    }
    
    const response = await this.alertsDb.insert(newAlert)
    return { ...newAlert, _rev: response.rev }
  }

  async getAlerts(status?: string, assetId?: string): Promise<Alert[]> {
    if (status) {
      const result = await this.alertsDb.view('alerts', 'by_status', { key: status, include_docs: true })
      return result.rows.map(row => row.doc!)
    } else if (assetId) {
      const result = await this.alertsDb.view('alerts', 'by_asset', { key: assetId, include_docs: true })
      return result.rows.map(row => row.doc!)
    } else {
      const result = await this.alertsDb.list({ include_docs: true })
      return result.rows.map(row => row.doc!)
    }
  }

  async updateAlert(alert: Alert): Promise<Alert> {
    const response = await this.alertsDb.insert(alert)
    return { ...alert, _rev: response.rev }
  }

  // Users methods
  async createUser(user: Omit<User, 'id' | 'created_at'>): Promise<User> {
    const newUser: User = {
      ...user,
      id: `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      created_at: new Date().toISOString()
    }
    
    await this.usersDb.insert({ ...newUser, _id: newUser.id } as any)
    return newUser
  }

  async getUserByPhone(phone: string): Promise<User | null> {
    try {
      const result = await this.usersDb.list({ include_docs: true })
      const user = result.rows.find(row => row.doc?.phone === phone)?.doc
      return user ? { ...user, id: user._id } as User : null
    } catch (error) {
      console.error('Error getting user by phone:', error)
      return null
    }
  }
}
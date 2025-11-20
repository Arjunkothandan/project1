import nano from 'nano';
export class DatabaseService {
    client;
    assetsDb;
    telemetryDb;
    alertsDb;
    checklistsDb;
    qualityLogsDb;
    usersDb;
    constructor() {
        const couchdbUrl = process.env.COUCHDB_URL || 'http://admin:password@localhost:5984';
        this.client = nano(couchdbUrl);
    }
    async initialize() {
        try {
            // Initialize databases
            await this.createDatabaseIfNotExists('rural_water_assets');
            await this.createDatabaseIfNotExists('rural_water_telemetry');
            await this.createDatabaseIfNotExists('rural_water_alerts');
            await this.createDatabaseIfNotExists('rural_water_checklists');
            await this.createDatabaseIfNotExists('rural_water_quality_logs');
            await this.createDatabaseIfNotExists('rural_water_users');
            // Set up database references
            this.assetsDb = this.client.use('rural_water_assets');
            this.telemetryDb = this.client.use('rural_water_telemetry');
            this.alertsDb = this.client.use('rural_water_alerts');
            this.checklistsDb = this.client.use('rural_water_checklists');
            this.qualityLogsDb = this.client.use('rural_water_quality_logs');
            this.usersDb = this.client.use('rural_water_users');
            // Create design documents for common views
            await this.createDesignDocuments();
            console.log('Database service initialized successfully');
        }
        catch (error) {
            console.error('Failed to initialize database service:', error);
            throw error;
        }
    }
    async createDatabaseIfNotExists(dbName) {
        try {
            await this.client.db.create(dbName);
            console.log(`Database ${dbName} created`);
        }
        catch (error) {
            if (error.error === 'file_exists') {
                console.log(`Database ${dbName} already exists`);
            }
            else {
                throw error;
            }
        }
    }
    async createDesignDocuments() {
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
            });
        }
        catch (error) {
            if (error.error !== 'conflict')
                throw error;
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
            });
        }
        catch (error) {
            if (error.error !== 'conflict')
                throw error;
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
            });
        }
        catch (error) {
            if (error.error !== 'conflict')
                throw error;
        }
    }
    // Assets methods
    async createAsset(asset) {
        const now = new Date().toISOString();
        const newAsset = {
            ...asset,
            _id: `asset_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            created_at: now,
            updated_at: now
        };
        const response = await this.assetsDb.insert(newAsset);
        return { ...newAsset, _rev: response.rev };
    }
    async getAssets(villageId) {
        if (villageId) {
            const result = await this.assetsDb.view('assets', 'by_village', { key: villageId, include_docs: true });
            return result.rows.map(row => row.doc);
        }
        else {
            const result = await this.assetsDb.list({ include_docs: true });
            return result.rows.map(row => row.doc);
        }
    }
    async getAsset(id) {
        try {
            return await this.assetsDb.get(id);
        }
        catch (error) {
            if (error.error === 'not_found')
                return null;
            throw error;
        }
    }
    async updateAsset(asset) {
        const updatedAsset = { ...asset, updated_at: new Date().toISOString() };
        const response = await this.assetsDb.insert(updatedAsset);
        return { ...updatedAsset, _rev: response.rev };
    }
    // Telemetry methods
    async saveTelemetry(telemetry) {
        const newTelemetry = {
            ...telemetry,
            _id: `telemetry_${telemetry.asset_id}_${Date.now()}`
        };
        const response = await this.telemetryDb.insert(newTelemetry);
        return { ...newTelemetry, _rev: response.rev };
    }
    async getLatestTelemetry(assetId) {
        try {
            const result = await this.telemetryDb.view('telemetry', 'by_asset', {
                key: assetId,
                include_docs: true,
                limit: 1,
                descending: true
            });
            return result.rows.length > 0 ? result.rows[0].doc : null;
        }
        catch (error) {
            console.error('Error getting latest telemetry:', error);
            return null;
        }
    }
    async getTelemetryHistory(assetId, limit = 100) {
        const result = await this.telemetryDb.view('telemetry', 'by_asset', {
            key: assetId,
            include_docs: true,
            limit,
            descending: true
        });
        return result.rows.map(row => row.doc);
    }
    // Alerts methods
    async createAlert(alert) {
        const newAlert = {
            ...alert,
            _id: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            triggered_at: new Date().toISOString()
        };
        const response = await this.alertsDb.insert(newAlert);
        return { ...newAlert, _rev: response.rev };
    }
    async getAlerts(status, assetId) {
        if (status) {
            const result = await this.alertsDb.view('alerts', 'by_status', { key: status, include_docs: true });
            return result.rows.map(row => row.doc);
        }
        else if (assetId) {
            const result = await this.alertsDb.view('alerts', 'by_asset', { key: assetId, include_docs: true });
            return result.rows.map(row => row.doc);
        }
        else {
            const result = await this.alertsDb.list({ include_docs: true });
            return result.rows.map(row => row.doc);
        }
    }
    async updateAlert(alert) {
        const response = await this.alertsDb.insert(alert);
        return { ...alert, _rev: response.rev };
    }
    // Users methods
    async createUser(user) {
        const newUser = {
            ...user,
            id: `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            created_at: new Date().toISOString()
        };
        await this.usersDb.insert({ ...newUser, _id: newUser.id });
        return newUser;
    }
    async getUserByPhone(phone) {
        try {
            const result = await this.usersDb.list({ include_docs: true });
            const user = result.rows.find(row => row.doc?.phone === phone)?.doc;
            return user ? { ...user, id: user._id } : null;
        }
        catch (error) {
            console.error('Error getting user by phone:', error);
            return null;
        }
    }
}

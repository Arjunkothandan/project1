export class InMemoryDatabaseService {
    assets = new Map();
    telemetry = new Map();
    alerts = new Map();
    users = new Map();
    async initialize() {
        console.log('🗄️  Using in-memory database for development');
        // Create demo users
        const demoUsers = [
            {
                id: 'user_1',
                firstName: 'Operator',
                lastName: 'One',
                email: 'operator1@example.com',
                phone: '+919876543210',
                role: 'user',
                village_id: 'village1',
                created_at: new Date().toISOString()
            },
            {
                id: 'user_2',
                firstName: 'GP',
                lastName: 'User',
                email: 'gpuser@example.com',
                phone: '+919876543211',
                role: 'government_engineer',
                village_id: 'village1',
                created_at: new Date().toISOString()
            }
        ];
        demoUsers.forEach(user => {
            this.users.set(user.phone, user);
        });
        // Create demo assets
        const demoAssets = [
            {
                _id: 'asset_001',
                type: 'pump',
                name: 'Primary Water Pump',
                village_id: 'village1',
                location: { lat: 28.6139, lng: 77.2090 },
                metadata: {
                    capacity: 1000,
                    installation_date: '2023-01-15',
                    manufacturer: 'AquaTech',
                    model: 'AT-1000'
                },
                status: 'active',
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            },
            {
                _id: 'asset_002',
                type: 'tank',
                name: 'Main Storage Tank',
                village_id: 'village1',
                location: { lat: 28.6159, lng: 77.2110 },
                metadata: {
                    capacity: 50000,
                    installation_date: '2023-01-10',
                    manufacturer: 'TankCorp',
                    model: 'TC-50K'
                },
                status: 'active',
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            }
        ];
        demoAssets.forEach(asset => {
            this.assets.set(asset._id, asset);
        });
        console.log(`✅ Demo data loaded: ${demoUsers.length} users, ${demoAssets.length} assets`);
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
        this.assets.set(newAsset._id, newAsset);
        return newAsset;
    }
    async getAssets(villageId) {
        const allAssets = Array.from(this.assets.values());
        if (villageId) {
            return allAssets.filter(asset => asset.village_id === villageId);
        }
        return allAssets;
    }
    async getAsset(id) {
        return this.assets.get(id) || null;
    }
    async updateAsset(asset) {
        const updatedAsset = { ...asset, updated_at: new Date().toISOString() };
        this.assets.set(asset._id, updatedAsset);
        return updatedAsset;
    }
    // Telemetry methods
    async saveTelemetry(telemetry) {
        const newTelemetry = {
            ...telemetry,
            _id: `telemetry_${telemetry.asset_id}_${Date.now()}`
        };
        const assetTelemetry = this.telemetry.get(telemetry.asset_id) || [];
        assetTelemetry.push(newTelemetry);
        // Keep only last 1000 readings per asset
        if (assetTelemetry.length > 1000) {
            assetTelemetry.splice(0, assetTelemetry.length - 1000);
        }
        this.telemetry.set(telemetry.asset_id, assetTelemetry);
        return newTelemetry;
    }
    async getLatestTelemetry(assetId) {
        const assetTelemetry = this.telemetry.get(assetId) || [];
        return assetTelemetry.length > 0 ? assetTelemetry[assetTelemetry.length - 1] : null;
    }
    async getTelemetryHistory(assetId, limit = 100) {
        const assetTelemetry = this.telemetry.get(assetId) || [];
        return assetTelemetry.slice(-limit).reverse();
    }
    // Alerts methods
    async createAlert(alert) {
        const newAlert = {
            ...alert,
            _id: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            triggered_at: new Date().toISOString()
        };
        this.alerts.set(newAlert._id, newAlert);
        return newAlert;
    }
    async getAlerts(status, assetId) {
        let alerts = Array.from(this.alerts.values());
        if (status) {
            alerts = alerts.filter(alert => alert.status === status);
        }
        if (assetId) {
            alerts = alerts.filter(alert => alert.asset_id === assetId);
        }
        return alerts.sort((a, b) => new Date(b.triggered_at).getTime() - new Date(a.triggered_at).getTime());
    }
    async updateAlert(alert) {
        this.alerts.set(alert._id, alert);
        return alert;
    }
    // Users methods
    async createUser(user) {
        const newUser = {
            ...user,
            id: `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            created_at: new Date().toISOString()
        };
        this.users.set(newUser.phone, newUser);
        return newUser;
    }
    async getUserByPhone(phone) {
        return this.users.get(phone) || null;
    }
}

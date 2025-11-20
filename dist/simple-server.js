import fastify from 'fastify';
import cors from '@fastify/cors';
const app = fastify({ logger: true });
// Register CORS
await app.register(cors, {
    origin: true,
    credentials: true
});
// Mock data
const assets = [
    {
        _id: 'asset_001',
        type: 'pump',
        name: 'Primary Water Pump',
        village_id: 'village1',
        location: { lat: 28.6139, lng: 77.209 },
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
        location: { lat: 28.6159, lng: 77.211 },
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
const alerts = [
    {
        _id: 'alert_001',
        asset_id: 'asset_001',
        title: 'High Current Detected',
        description: 'Pump current spike detected - possible mechanical issue',
        severity: 'high',
        status: 'active',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
    }
];
const telemetry = [];
// Routes
app.get('/api/assets', async () => {
    return { success: true, data: assets };
});
app.get('/api/alerts', async () => {
    return { success: true, data: alerts };
});
app.get('/api/alerts/active', async () => {
    return { success: true, data: alerts.filter(a => a.status === 'active') };
});
app.get('/api/telemetry/:assetId', async (request) => {
    const { assetId } = request.params;
    const assetTelemetry = telemetry
        .filter(t => t.asset_id === assetId)
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, 100);
    return { success: true, data: assetTelemetry };
});
app.post('/api/telemetry', async (request) => {
    const data = request.body;
    const telemetryEntry = {
        _id: `telemetry_${Date.now()}`,
        ...data,
        received_at: new Date().toISOString()
    };
    telemetry.push(telemetryEntry);
    // Keep only last 1000 entries
    if (telemetry.length > 1000) {
        telemetry.splice(0, telemetry.length - 1000);
    }
    console.log('📊 Received telemetry:', JSON.stringify(data, null, 2));
    return { success: true, data: telemetryEntry };
});
app.post('/api/auth/login', async (request) => {
    const { phone, otp } = request.body;
    if (phone === '+919876543210' && otp === '123456') {
        return {
            success: true,
            token: 'demo-token-' + Date.now(),
            user: {
                id: 'user_001',
                phone,
                name: 'Demo Operator',
                role: 'operator',
                village_id: 'village1'
            }
        };
    }
    return { success: false, message: 'Invalid credentials' };
});
app.get('/health', async () => {
    return { status: 'ok', timestamp: new Date().toISOString() };
});
// Start server
const start = async () => {
    try {
        const port = 3005;
        await app.listen({ port, host: '0.0.0.0' });
        console.log(`🚀 Backend server running on http://localhost:${port}`);
        console.log('🗄️  Using simple in-memory database');
        console.log('✅ Demo data loaded: 2 assets, 1 alert');
    }
    catch (err) {
        console.error('❌ Server start error:', err);
        process.exit(1);
    }
};
start();

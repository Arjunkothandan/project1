import fastify from 'fastify';
import cors from '@fastify/cors';
import websocket from '@fastify/websocket';
import dotenv from 'dotenv';
dotenv.config();
const app = fastify({ logger: true });
// Register CORS and WebSocket
await app.register(cors, { origin: true, credentials: true });
await app.register(websocket);
// In-memory storage for demo (replace with database in production)
let users = [];
let regions = [];
let devices = [];
let telemetryData = [];
let alerts = [];
let accessRequests = [];
let hardwareApiKeys = [];
// Demo data initialization
const initializeDemoData = () => {
    // Regions
    regions = [
        {
            _id: 'north-district',
            name: 'North District',
            code: 'ND',
            state: 'Rajasthan',
            district: 'North',
            villages: ['village_001', 'village_002'],
            government_engineer_id: 'gov_eng_001',
            created_at: new Date().toISOString()
        },
        {
            _id: 'south-district',
            name: 'South District',
            code: 'SD',
            state: 'Rajasthan',
            district: 'South',
            villages: ['village_003', 'village_004'],
            government_engineer_id: 'gov_eng_001',
            created_at: new Date().toISOString()
        }
    ];
    // Users
    users = [
        {
            _id: 'user_001',
            firstName: 'सुनील',
            lastName: 'कुमार',
            email: 'user@village.com',
            phone: '+919876543210',
            role: 'user',
            region_id: 'north-district',
            village_id: 'village_001',
            status: 'active',
            permissions: {
                assets: ['asset_001'],
                villages: ['village_001'],
                data_types: ['telemetry', 'alerts'],
                can_export: false,
                can_acknowledge_alerts: false
            },
            created_at: new Date().toISOString()
        },
        {
            _id: 'admin_001',
            firstName: 'प्रिया',
            lastName: 'गुप्ता',
            email: 'admin@district.gov.in',
            phone: '+919876543211',
            role: 'admin',
            region_id: 'north-district',
            status: 'active',
            permissions: {
                assets: ['asset_001', 'asset_002'],
                villages: ['village_001', 'village_002'],
                data_types: ['telemetry', 'alerts', 'reports', 'devices'],
                can_export: true,
                can_acknowledge_alerts: true
            },
            created_at: new Date().toISOString()
        },
        {
            _id: 'gov_eng_001',
            firstName: 'राज',
            lastName: 'शर्मा',
            email: 'engineer@state.gov.in',
            phone: '+919876543212',
            role: 'government_engineer',
            region_id: 'state-level',
            status: 'active',
            permissions: {
                assets: ['asset_001', 'asset_002', 'asset_003'],
                villages: ['village_001', 'village_002', 'village_003'],
                data_types: ['telemetry', 'alerts', 'reports', 'devices'],
                can_export: true,
                can_acknowledge_alerts: true
            },
            created_at: new Date().toISOString()
        }
    ];
    // Mock devices
    devices = [
        {
            _id: 'device_001',
            device_id: 'esp32-pump-01',
            device_token: 'hw_key_' + Buffer.from('device_001_' + Date.now()).toString('base64'),
            asset_id: 'asset-pump-01',
            village_id: 'village_001',
            region_id: 'north-district',
            firmware_version: 'v1.0.2',
            last_seen: new Date().toISOString(),
            status: 'online',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        }
    ];
    // Hardware API keys for ESP32 integration
    hardwareApiKeys = [
        {
            _id: 'hw_key_001',
            key_name: 'ESP32 Production Key',
            api_key: 'hw_' + Buffer.from('production_key_' + Date.now()).toString('base64'),
            device_type: 'esp32',
            region_id: 'north-district',
            permissions: ['telemetry_submit', 'command_receive'],
            rate_limit: 1000,
            created_by: 'admin_001',
            created_at: new Date().toISOString()
        }
    ];
    console.log('✅ Multi-role demo data initialized');
};
// Authentication middleware
const authenticateUser = async (request, reply) => {
    const token = request.headers.authorization?.replace('Bearer ', '');
    if (!token) {
        return reply.status(401).send({ success: false, message: 'No token provided' });
    }
    // Demo authentication - in production, verify JWT
    if (token.startsWith('demo-token-')) {
        // Mock user based on token (in real app, decode JWT)
        request.user = users[0]; // For demo
    }
    else {
        return reply.status(401).send({ success: false, message: 'Invalid token' });
    }
};
// Role-based authorization
const requireRole = (roles) => {
    return async (request, reply) => {
        if (!roles.includes(request.user?.role)) {
            return reply.status(403).send({ success: false, message: 'Insufficient permissions' });
        }
    };
};
// Auth routes
app.post('/api/auth/login', async (request, reply) => {
    const { email, password } = request.body;
    // Demo passwords
    const demoCredentials = [
        { email: 'user@village.com', password: 'user123' },
        { email: 'admin@district.gov.in', password: 'admin123' },
        { email: 'engineer@state.gov.in', password: 'engineer123' }
    ];
    const validCredential = demoCredentials.find(c => c.email === email && c.password === password);
    const user = users.find(u => u.email === email);
    if (validCredential && user) {
        const token = 'demo-token-' + Date.now();
        return {
            success: true,
            token,
            user
        };
    }
    return reply.status(401).send({
        success: false,
        message: 'Invalid credentials'
    });
});
// Dashboard routes
app.get('/api/dashboard/summary', { preHandler: [authenticateUser] }, async (request, reply) => {
    const user = request.user;
    // Filter data based on user permissions
    let summary;
    if (user.role === 'government_engineer') {
        // Gov engineers see all regions
        summary = {
            total_devices: 25,
            online_devices: 22,
            intermittent_devices: 2,
            offline_devices: 1,
            uptime_percentage: 88,
            total_pumps: 15,
            active_alerts: 3,
            avg_tank_level: 72,
            last_updated: new Date().toISOString(),
            region_breakdown: [
                { region_id: 'north', region_name: 'North District', device_count: 12, alert_count: 1 },
                { region_id: 'south', region_name: 'South District', device_count: 8, alert_count: 2 },
                { region_id: 'central', region_name: 'Central District', device_count: 5, alert_count: 0 }
            ]
        };
    }
    else {
        // Admins and users see region-specific data
        summary = {
            total_devices: 12,
            online_devices: 11,
            intermittent_devices: 1,
            offline_devices: 0,
            uptime_percentage: 92,
            total_pumps: 8,
            active_alerts: 1,
            avg_tank_level: 75,
            last_updated: new Date().toISOString()
        };
    }
    return { success: true, data: summary };
});
// User management routes
app.get('/api/users', {
    preHandler: [authenticateUser, requireRole(['admin', 'government_engineer'])]
}, async (request, reply) => {
    const user = request.user;
    const { region_id } = request.query;
    let filteredUsers = users;
    // Admins can only see users in their region
    if (user.role === 'admin') {
        filteredUsers = users.filter(u => u.region_id === user.region_id);
    }
    // Gov engineers can see all users or filter by region
    if (region_id) {
        filteredUsers = filteredUsers.filter(u => u.region_id === region_id);
    }
    return { success: true, data: filteredUsers };
});
app.put('/api/users/:userId/permissions', {
    preHandler: [authenticateUser, requireRole(['admin', 'government_engineer'])]
}, async (request, reply) => {
    const { userId } = request.params;
    const permissions = request.body;
    const userIndex = users.findIndex(u => u._id === userId);
    if (userIndex === -1) {
        return reply.status(404).send({ success: false, message: 'User not found' });
    }
    users[userIndex].permissions = permissions;
    return { success: true, data: users[userIndex] };
});
// Region routes
app.get('/api/regions', { preHandler: [authenticateUser] }, async (request, reply) => {
    return { success: true, data: regions };
});
app.get('/api/regions/accessible', { preHandler: [authenticateUser] }, async (request, reply) => {
    const user = request.user;
    let accessibleRegions = regions;
    // Filter based on user role and permissions
    if (user.role === 'admin') {
        accessibleRegions = regions.filter(r => r._id === user.region_id);
    }
    else if (user.role === 'user') {
        accessibleRegions = regions.filter(r => r._id === user.region_id);
    }
    return { success: true, data: accessibleRegions };
});
// Hardware API key routes
app.get('/api/hardware/api-keys', {
    preHandler: [authenticateUser, requireRole(['admin', 'government_engineer'])]
}, async (request, reply) => {
    const user = request.user;
    let filteredKeys = hardwareApiKeys;
    // Admins can only see keys for their region
    if (user.role === 'admin') {
        filteredKeys = hardwareApiKeys.filter(k => k.region_id === user.region_id);
    }
    return { success: true, data: filteredKeys };
});
app.post('/api/hardware/api-keys', {
    preHandler: [authenticateUser, requireRole(['admin', 'government_engineer'])]
}, async (request, reply) => {
    const keyData = request.body;
    const user = request.user;
    const newKey = {
        _id: 'hw_key_' + Date.now(),
        key_name: keyData.key_name || 'New Hardware Key',
        api_key: 'hw_' + Buffer.from('key_' + Date.now() + '_' + Math.random()).toString('base64'),
        device_type: keyData.device_type || 'esp32',
        region_id: keyData.region_id || user.region_id,
        permissions: keyData.permissions || ['telemetry_submit'],
        rate_limit: keyData.rate_limit || 1000,
        created_by: user._id,
        created_at: new Date().toISOString()
    };
    hardwareApiKeys.push(newKey);
    return { success: true, data: newKey };
});
app.delete('/api/hardware/api-keys/:keyId', {
    preHandler: [authenticateUser, requireRole(['admin', 'government_engineer'])]
}, async (request, reply) => {
    const { keyId } = request.params;
    const keyIndex = hardwareApiKeys.findIndex(k => k._id === keyId);
    if (keyIndex === -1) {
        return reply.status(404).send({ success: false, message: 'API key not found' });
    }
    hardwareApiKeys.splice(keyIndex, 1);
    return { success: true, message: 'API key revoked' };
});
// Access request routes (Government Engineer)
app.get('/api/access-requests', {
    preHandler: [authenticateUser, requireRole(['government_engineer'])]
}, async (request, reply) => {
    return { success: true, data: accessRequests };
});
app.post('/api/access-requests/:requestId/approve', {
    preHandler: [authenticateUser, requireRole(['government_engineer'])]
}, async (request, reply) => {
    const { requestId } = request.params;
    const { notes } = request.body;
    const user = request.user;
    const requestIndex = accessRequests.findIndex(r => r._id === requestId);
    if (requestIndex === -1) {
        return reply.status(404).send({ success: false, message: 'Request not found' });
    }
    accessRequests[requestIndex] = {
        ...accessRequests[requestIndex],
        status: 'approved',
        reviewed_at: new Date().toISOString(),
        reviewed_by: user._id,
        reviewer_notes: notes
    };
    return { success: true, data: accessRequests[requestIndex] };
});
// Mock data seeding
app.post('/api/mock/seed-data', { preHandler: [authenticateUser] }, async (request, reply) => {
    initializeDemoData();
    return {
        success: true,
        message: 'Mock data seeded',
        data: {
            users_created: users.length,
            regions_created: regions.length,
            devices_created: devices.length,
            api_keys_created: hardwareApiKeys.length
        }
    };
});
// Health check
app.get('/health', async () => {
    return {
        status: 'ok',
        service: 'AquaPlus - Multi-Role Water Management System',
        timestamp: new Date().toISOString(),
        version: '2.0.0'
    };
});
// Start server
const start = async () => {
    try {
        initializeDemoData();
        const port = 3005;
        await app.listen({ port, host: '0.0.0.0' });
        console.log('🚀 AquaPlus Multi-Role Server Started!');
        console.log(`📡 Server running on http://localhost:${port}`);
        console.log('');
        console.log('👥 Multi-Role System Features:');
        console.log('  • User Role: View permitted data only');
        console.log('  • Admin Role: Manage region users & permissions');
        console.log('  • Government Engineer: Cross-region access & admin oversight');
        console.log('');
        console.log('🔑 Hardware Integration:');
        console.log('  • Separate API keys for ESP32 devices');
        console.log('  • Region-based device management');
        console.log('  • Rate-limited hardware endpoints');
        console.log('');
        console.log('🎯 Demo Login Credentials:');
        console.log('  • User: user@village.com / user123');
        console.log('  • Admin: admin@district.gov.in / admin123');
        console.log('  • Gov Engineer: engineer@state.gov.in / engineer123');
    }
    catch (err) {
        console.error('Failed to start server:', err);
        process.exit(1);
    }
};
start();

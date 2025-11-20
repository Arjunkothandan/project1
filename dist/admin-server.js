import fastify from 'fastify';
import cors from '@fastify/cors';
import websocket from '@fastify/websocket';
import { Server as SocketIOServer } from 'socket.io';
import dotenv from 'dotenv';
import { adminRoutes } from './routes/admin.js';
import { telemetryIngestionRoutes } from './routes/telemetry-ingestion.js';
import { InMemoryDatabaseService } from './services/memory-database.js';
dotenv.config();
const app = fastify({
    logger: true
});
// Register CORS
await app.register(cors, {
    origin: true,
    credentials: true
});
// Register WebSocket support
await app.register(websocket);
// Initialize database service - use in-memory for development
const dbService = new InMemoryDatabaseService();
await dbService.initialize();
app.db = dbService;
// Initialize Socket.IO for real-time updates
const io = new SocketIOServer(app.server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});
app.io = io;
// Socket.IO connection handling
io.on('connection', (socket) => {
    app.log.info(`Admin client connected: ${socket.id}`);
    socket.on('subscribe_telemetry', (assetId) => {
        socket.join(`telemetry_${assetId}`);
        app.log.info(`Admin client ${socket.id} subscribed to telemetry for asset ${assetId}`);
    });
    socket.on('subscribe_alerts', () => {
        socket.join('alerts');
        app.log.info(`Admin client ${socket.id} subscribed to alerts`);
    });
    socket.on('subscribe_device_status', () => {
        socket.join('device_status');
        app.log.info(`Admin client ${socket.id} subscribed to device status updates`);
    });
    socket.on('unsubscribe_telemetry', (assetId) => {
        socket.leave(`telemetry_${assetId}`);
        app.log.info(`Admin client ${socket.id} unsubscribed from telemetry for asset ${assetId}`);
    });
    socket.on('disconnect', () => {
        app.log.info(`Admin client disconnected: ${socket.id}`);
    });
});
// WebSocket endpoint for real-time updates
app.register(async function (fastify) {
    fastify.get('/ws/telemetry', { websocket: true }, (connection, req) => {
        connection.socket.on('message', message => {
            // Handle WebSocket messages if needed
            console.log('WebSocket message received:', message.toString());
        });
        connection.socket.on('close', () => {
            console.log('WebSocket connection closed');
        });
    });
});
// Register admin routes
await app.register(adminRoutes, { prefix: '/api/admin' });
// Register telemetry ingestion routes  
await app.register(telemetryIngestionRoutes, { prefix: '/api/devices' });
// Legacy auth routes for backward compatibility
app.post('/api/auth/login', async (request, reply) => {
    // Redirect to admin login
    return reply.redirect(307, '/api/admin/login');
});
// Health check
app.get('/health', async () => {
    return {
        status: 'ok',
        service: 'Rural Water O&M Admin Server',
        timestamp: new Date().toISOString(),
        version: '1.0.0'
    };
});
// API documentation endpoint
app.get('/api/docs', async () => {
    return {
        title: 'Rural Water O&M Admin API',
        version: '1.0.0',
        description: 'Comprehensive API for managing rural water infrastructure',
        endpoints: {
            admin: {
                'POST /api/admin/login': 'Admin authentication',
                'GET /api/admin/summary': 'Dashboard summary data',
                'GET /api/admin/devices': 'List all devices',
                'POST /api/admin/devices': 'Register new device',
                'DELETE /api/admin/devices/:id': 'Revoke device token',
                'GET /api/admin/telemetry': 'Get telemetry data with filtering',
                'GET /api/admin/rules': 'List all rules',
                'POST /api/admin/rules': 'Create new rule',
                'PUT /api/admin/rules/:id': 'Update rule',
                'POST /api/admin/rules/test': 'Test rule with sample data',
                'GET /api/admin/alerts': 'List alerts with filtering',
                'POST /api/admin/alerts/:id/acknowledge': 'Acknowledge alert',
                'POST /api/admin/commands/:deviceId': 'Send command to device',
                'GET /api/admin/reports': 'Generate reports',
                'POST /api/admin/seed-demo': 'Seed demo data',
                'POST /api/admin/simulate-alert': 'Simulate alert for demo',
                'GET /api/admin/settings': 'Get system settings',
                'PUT /api/admin/settings': 'Update system settings'
            },
            devices: {
                'POST /api/devices/telemetry': 'Submit telemetry data (requires device token)',
                'POST /api/devices/command-ack': 'Acknowledge command (requires device token)',
                'GET /api/devices/health': 'Device service health check'
            },
            websocket: {
                'WS /ws/telemetry': 'Real-time telemetry and alerts stream'
            }
        }
    };
});
// Start server
const start = async () => {
    try {
        const port = 3005;
        await app.listen({ port, host: '0.0.0.0' });
        console.log('🚀 Rural Water O&M Admin Server Started Successfully!');
        console.log(`📡 Server running on http://localhost:${port}`);
        console.log(`📊 Admin Dashboard API: http://localhost:${port}/api/admin/`);
        console.log(`🔌 Device Telemetry API: http://localhost:${port}/api/devices/`);
        console.log(`📞 WebSocket Stream: ws://localhost:${port}/ws/telemetry`);
        console.log(`📚 API Documentation: http://localhost:${port}/api/docs`);
        console.log(`💊 Health Check: http://localhost:${port}/health`);
        console.log('');
        console.log('🎯 Demo Features Available:');
        console.log('  • POST /api/admin/seed-demo - Create sample village and devices');
        console.log('  • POST /api/admin/simulate-alert - Trigger demo alerts');
        console.log('  • Device token authentication for ESP32 devices');
        console.log('  • Real-time WebSocket updates for live demo');
        console.log('');
        console.log('👤 Default Admin Login:');
        console.log('  Email: admin@ruralwater.gov.in');
        console.log('  Password: admin123');
        // Graceful shutdown handlers
        const gracefulShutdown = async (signal) => {
            app.log.info(`${signal} received, shutting down gracefully`);
            await app.close();
            process.exit(0);
        };
        process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
        process.on('SIGINT', () => gracefulShutdown('SIGINT'));
    }
    catch (err) {
        console.error('Failed to start admin server:', err);
        process.exit(1);
    }
};
start();

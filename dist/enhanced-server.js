import fastify from 'fastify';
import cors from '@fastify/cors';
import websocket from '@fastify/websocket';
// import multipart from '@fastify/multipart'
import { OTPService } from './services/otp-service';
const app = fastify({ logger: true });
const otpService = new OTPService();
// Register CORS and WebSocket
await app.register(cors, { origin: true, credentials: true });
await app.register(websocket);
// await app.register(multipart)
// User roles
var UserRole;
(function (UserRole) {
    UserRole["USER"] = "user";
    UserRole["ADMIN"] = "admin";
    UserRole["GOVERNMENT_ENGINEER"] = "government_engineer";
})(UserRole || (UserRole = {}));
// Mock databases
const users = new Map([
    ['+919876543210', { id: 'user_001', phone: '+919876543210', name: 'रामू पटेल', role: UserRole.USER, village_id: 'village1', created_at: new Date().toISOString() }],
    ['+919876543211', { id: 'admin_001', phone: '+919876543211', name: 'सुनीता शर्मा', role: UserRole.ADMIN, village_id: 'village1', created_at: new Date().toISOString() }],
    ['+919876543212', { id: 'gov_eng_001', phone: '+919876543212', name: 'डॉ. अमित कुमार', role: UserRole.GOVERNMENT_ENGINEER, department: 'PWD', created_at: new Date().toISOString() }]
]);
const assets = [
    {
        _id: 'asset_001',
        type: 'pump',
        name: 'प्राथमिक पानी पंप',
        village_id: 'village1',
        location: { lat: 28.6139, lng: 77.209 },
        metadata: { capacity: 1000, installation_date: '2023-01-15', manufacturer: 'AquaTech' },
        status: 'active',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
    },
    {
        _id: 'asset_002',
        type: 'tank',
        name: 'मुख्य भंडारण टैंक',
        village_id: 'village1',
        location: { lat: 28.6159, lng: 77.211 },
        metadata: { capacity: 50000, installation_date: '2023-01-10', manufacturer: 'TankCorp' },
        status: 'active',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
    }
];
const alerts = [
    {
        _id: 'alert_001',
        asset_id: 'asset_001',
        title: 'उच्च करंट का पता चला',
        description: 'पंप करंट स्पाइक का पता चला - यांत्रिक समस्या हो सकती है',
        severity: 'high',
        status: 'active',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
    }
];
const feedbacks = [];
const chatHistory = [];
const userActivity = [];
const pipeInspections = [];
const telemetry = [];
// Helper function to log user activity
function logUserActivity(userId, action, details = {}) {
    userActivity.push({
        _id: `activity_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        user_id: userId,
        action,
        details,
        timestamp: new Date().toISOString()
    });
}
// Authentication middleware
async function authenticateUser(request, reply) {
    const token = request.headers.authorization?.replace('Bearer ', '');
    if (!token || !token.startsWith('token_')) {
        return reply.status(401).send({ success: false, message: 'Authentication required' });
    }
    const phone = token.replace('token_', '').replace(/_.*/, '');
    const user = users.get(phone);
    if (!user) {
        return reply.status(401).send({ success: false, message: 'Invalid token' });
    }
    request.user = user;
}
// Role-based access control
function requireRole(roles) {
    return async (request, reply) => {
        if (!roles.includes(request.user.role)) {
            return reply.status(403).send({ success: false, message: 'Insufficient permissions' });
        }
    };
}
// Auth routes
app.post('/api/auth/send-otp', async (request) => {
    const { phone } = request.body;
    if (!phone || !phone.match(/^\+91\d{10}$/)) {
        return { success: false, message: 'Invalid phone number format' };
    }
    const result = await otpService.sendOTP(phone);
    return result;
});
// Login endpoint (compatible with frontend)
app.post('/api/auth/login', async (request, reply) => {
    const { email, password } = request.body;
    // Demo users for testing
    const demoUsers = [
        {
            id: 'user_001',
            firstName: 'राज',
            lastName: 'पटेल',
            email: 'raj.patel@village.com',
            phone: '+919876543210',
            password: 'user123',
            role: 'user'
        },
        {
            id: 'admin_001',
            firstName: 'सुनीता',
            lastName: 'शर्मा',
            email: 'sunita.sharma@admin.gov.in',
            phone: '+919876543211',
            password: 'admin123',
            role: 'admin'
        },
        {
            id: 'engineer_001',
            firstName: 'विकास',
            lastName: 'कुमार',
            email: 'vikas.kumar@engineer.gov.in',
            phone: '+919876543212',
            password: 'engineer123',
            role: 'government_engineer'
        }
    ];
    // Find user by email and password
    const user = demoUsers.find(u => u.email === email && u.password === password);
    if (user) {
        const token = 'demo-jwt-token-' + Date.now();
        return {
            success: true,
            token,
            user
        };
    }
    // Legacy phone/OTP support for backward compatibility
    const { phone, otp } = request.body;
    if (phone === '+919876543210' && otp === '123456') {
        const token = 'demo-jwt-token-' + Date.now();
        return {
            success: true,
            token,
            user: {
                id: 'user_001',
                firstName: 'राज',
                lastName: 'पटेल',
                email: 'raj.patel@village.com',
                phone,
                role: 'user',
                village_id: 'village1'
            }
        };
    }
    return reply.status(401).send({
        success: false,
        message: 'Invalid credentials'
    });
});
// Signup endpoint
app.post('/api/auth/signup', async (request, reply) => {
    const { firstName, lastName, email, phone, password, role } = request.body;
    // Simple validation
    if (!firstName || !lastName || !email || !phone || !password || !role) {
        return reply.status(400).send({
            success: false,
            message: 'All fields are required'
        });
    }
    // Create new user (in real app, would check for existing users and hash password)
    const newUser = {
        id: 'user_' + Date.now(),
        firstName,
        lastName,
        email,
        phone,
        role,
        village_id: role === 'user' ? 'village1' : undefined
    };
    const token = 'demo-jwt-token-' + Date.now();
    return {
        success: true,
        token,
        user: newUser
    };
});
// Get current OTP (for demo purposes)
app.get('/api/auth/demo-otp/:phone', async (request) => {
    const { phone } = request.params;
    const otp = otpService.getCurrentOTP(phone);
    return { phone, otp: otp || 'No active OTP' };
});
// Assets routes
app.get('/api/assets', { preHandler: [authenticateUser] }, async (request) => {
    logUserActivity(request.user.id, 'view_assets');
    return { success: true, data: assets };
});
// Alerts routes
app.get('/api/alerts', { preHandler: [authenticateUser] }, async (request) => {
    logUserActivity(request.user.id, 'view_alerts');
    return { success: true, data: alerts };
});
app.get('/api/alerts/active', { preHandler: [authenticateUser] }, async (request) => {
    const activeAlerts = alerts.filter(a => a.status === 'active');
    return { success: true, data: activeAlerts };
});
// Telemetry routes
app.get('/api/telemetry/:assetId', { preHandler: [authenticateUser] }, async (request) => {
    const { assetId } = request.params;
    const assetTelemetry = telemetry
        .filter(t => t.asset_id === assetId)
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, 100);
    logUserActivity(request.user.id, 'view_telemetry', { asset_id: assetId });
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
    if (telemetry.length > 1000) {
        telemetry.splice(0, telemetry.length - 1000);
    }
    console.log('📊 Received telemetry:', JSON.stringify(data, null, 2));
    return { success: true, data: telemetryEntry };
});
// Feedback system
app.post('/api/feedback', { preHandler: [authenticateUser] }, async (request) => {
    const { title, description, category, priority } = request.body;
    const feedback = {
        _id: `feedback_${Date.now()}`,
        user_id: request.user.id,
        user_name: request.user.name,
        user_phone: request.user.phone,
        title,
        description,
        category: category || 'general',
        priority: priority || 'medium',
        status: 'pending',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
    };
    feedbacks.push(feedback);
    logUserActivity(request.user.id, 'submit_feedback', { feedback_id: feedback._id, title });
    return { success: true, data: feedback };
});
app.get('/api/feedback', {
    preHandler: [authenticateUser, requireRole([UserRole.ADMIN, UserRole.GOVERNMENT_ENGINEER])]
}, async (request) => {
    logUserActivity(request.user.id, 'view_all_feedback');
    return { success: true, data: feedbacks };
});
app.get('/api/feedback/my', { preHandler: [authenticateUser] }, async (request) => {
    const userFeedbacks = feedbacks.filter(f => f.user_id === request.user.id);
    return { success: true, data: userFeedbacks };
});
app.put('/api/feedback/:id/resolve', {
    preHandler: [authenticateUser, requireRole([UserRole.ADMIN])]
}, async (request) => {
    const { id } = request.params;
    const { resolution, status } = request.body;
    const feedback = feedbacks.find(f => f._id === id);
    if (!feedback) {
        return { success: false, message: 'Feedback not found' };
    }
    feedback.resolution = resolution;
    feedback.status = status || 'resolved';
    feedback.resolved_by = request.user.id;
    feedback.resolved_at = new Date().toISOString();
    feedback.updated_at = new Date().toISOString();
    logUserActivity(request.user.id, 'resolve_feedback', { feedback_id: id, status });
    return { success: true, data: feedback };
});
// Chat system
app.post('/api/chat', { preHandler: [authenticateUser] }, async (request) => {
    const { message, type } = request.body;
    const chatEntry = {
        _id: `chat_${Date.now()}`,
        user_id: request.user.id,
        user_name: request.user.name,
        user_role: request.user.role,
        message,
        type: type || 'general',
        timestamp: new Date().toISOString()
    };
    // AI response simulation
    let aiResponse = '';
    if (type === 'feedback') {
        aiResponse = 'आपकी प्रतिक्रिया दर्ज की गई है। हमारी टीम जल्द ही इसकी समीक्षा करेगी।';
    }
    else {
        aiResponse = 'नमस्कार! मैं आपकी कैसे मदद कर सकता हूँ? पानी की आपूर्ति से संबंधित कोई भी प्रश्न पूछें।';
    }
    const aiChatEntry = {
        _id: `chat_${Date.now() + 1}`,
        user_id: 'ai_assistant',
        user_name: 'ग्राम सहायक',
        user_role: 'assistant',
        message: aiResponse,
        type: 'response',
        timestamp: new Date().toISOString()
    };
    chatHistory.push(chatEntry, aiChatEntry);
    logUserActivity(request.user.id, 'chat_interaction', { message_type: type });
    return { success: true, data: { user_message: chatEntry, ai_response: aiChatEntry } };
});
app.get('/api/chat/history', { preHandler: [authenticateUser] }, async (request) => {
    const userChats = chatHistory.filter(c => c.user_id === request.user.id || c.user_id === 'ai_assistant');
    return { success: true, data: userChats };
});
// Pipe inspection with camera
app.post('/api/inspections', { preHandler: [authenticateUser] }, async (request) => {
    const data = await request.file();
    if (!data) {
        return { success: false, message: 'No image uploaded' };
    }
    // In production, save to cloud storage (AWS S3, Google Cloud Storage)
    const filename = `inspection_${Date.now()}_${data.filename}`;
    const inspection = {
        _id: `inspection_${Date.now()}`,
        user_id: request.user.id,
        user_name: request.user.name,
        filename,
        original_name: data.filename,
        mimetype: data.mimetype,
        size: data.file.bytesRead || 0,
        notes: 'Pipe inspection image',
        location: 'GPS coordinates to be added',
        timestamp: new Date().toISOString()
    };
    pipeInspections.push(inspection);
    logUserActivity(request.user.id, 'upload_inspection', { inspection_id: inspection._id });
    return { success: true, data: inspection };
});
app.get('/api/inspections', { preHandler: [authenticateUser] }, async (request) => {
    const userInspections = request.user.role === UserRole.USER
        ? pipeInspections.filter(i => i.user_id === request.user.id)
        : pipeInspections;
    return { success: true, data: userInspections };
});
// User management for admin and government engineer
app.get('/api/users', {
    preHandler: [authenticateUser, requireRole([UserRole.ADMIN, UserRole.GOVERNMENT_ENGINEER])]
}, async (request) => {
    const userList = Array.from(users.values()).map(user => ({
        id: user.id,
        phone: user.phone,
        name: user.name,
        role: user.role,
        village_id: user.village_id,
        created_at: user.created_at
    }));
    logUserActivity(request.user.id, 'view_users');
    return { success: true, data: userList };
});
app.get('/api/users/:userId/activity', {
    preHandler: [authenticateUser, requireRole([UserRole.ADMIN, UserRole.GOVERNMENT_ENGINEER])]
}, async (request) => {
    const { userId } = request.params;
    const activities = userActivity.filter(a => a.user_id === userId);
    logUserActivity(request.user.id, 'view_user_activity', { target_user_id: userId });
    return { success: true, data: activities };
});
// Analytics and reporting
app.get('/api/analytics/dashboard', {
    preHandler: [authenticateUser, requireRole([UserRole.ADMIN, UserRole.GOVERNMENT_ENGINEER])]
}, async (request) => {
    const analytics = {
        total_users: users.size,
        active_assets: assets.filter(a => a.status === 'active').length,
        pending_feedback: feedbacks.filter(f => f.status === 'pending').length,
        total_inspections: pipeInspections.length,
        recent_activities: userActivity.slice(-10),
        user_distribution: {
            users: Array.from(users.values()).filter(u => u.role === UserRole.USER).length,
            admins: Array.from(users.values()).filter(u => u.role === UserRole.ADMIN).length,
            engineers: Array.from(users.values()).filter(u => u.role === UserRole.GOVERNMENT_ENGINEER).length
        }
    };
    return { success: true, data: analytics };
});
// WebSocket endpoint for real-time updates
app.register(async function (fastify) {
    fastify.get('/ws', { websocket: true }, (connection, req) => {
        connection.socket.send(JSON.stringify({ type: 'connected', message: 'WebSocket connected' }));
        connection.socket.on('message', (message) => {
            try {
                const data = JSON.parse(message.toString());
                if (data.type === 'subscribe_telemetry') {
                    // Handle telemetry subscription
                    connection.socket.send(JSON.stringify({
                        type: 'subscribed',
                        asset_id: data.asset_id
                    }));
                }
                if (data.type === 'ping') {
                    connection.socket.send(JSON.stringify({ type: 'pong' }));
                }
            }
            catch (error) {
                console.error('WebSocket message error:', error);
                connection.socket.send(JSON.stringify({
                    type: 'error',
                    message: 'Invalid message format'
                }));
            }
        });
        connection.socket.on('close', () => {
            console.log('WebSocket connection closed');
        });
    });
});
// Health check
app.get('/health', async () => {
    return { status: 'ok', timestamp: new Date().toISOString() };
});
// Start server
const start = async () => {
    try {
        const port = 3005;
        await app.listen({ port, host: '0.0.0.0' });
        console.log(`🚀 Enhanced Rural Water O&M Server running on http://localhost:${port}`);
        console.log('👥 Multi-role system: User, Admin, Government Engineer');
        console.log('📱 OTP-based authentication enabled');
        console.log('🤖 AI Chatbot integrated');
        console.log('📷 Camera inspection features available');
        console.log('📊 User activity tracking enabled');
        console.log(`📞 Demo users:`);
        console.log(`   User: +919876543210 (रामू पटेल)`);
        console.log(`   Admin: +919876543211 (सुनीता शर्मा)`);
        console.log(`   Govt Engineer: +919876543212 (डॉ. अमित कुमार)`);
    }
    catch (err) {
        console.error('❌ Server start error:', err);
        process.exit(1);
    }
};
start();

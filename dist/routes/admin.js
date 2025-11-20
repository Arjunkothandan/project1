import jwt from 'jsonwebtoken';
// Demo admin users
const adminUsers = [
    {
        _id: 'admin_001',
        username: 'admin',
        email: 'admin@ruralwater.gov.in',
        password: 'admin123',
        role: 'super_admin',
        permissions: ['all'],
        created_at: new Date().toISOString(),
        status: 'active'
    }
];
// In-memory storage (in production, use proper database)
let devices = [];
let telemetryData = [];
let rules = [];
let alerts = [];
let commands = [];
let settings = {
    _id: 'settings_001',
    timezone: 'Asia/Kolkata',
    languages: ['en', 'hi'],
    branding: {
        organization_name: 'Rural Water Management System',
        primary_color: '#3B82F6'
    },
    smtp: {
        host: 'smtp.gmail.com',
        port: 587,
        username: '',
        password: '',
        from_email: 'admin@ruralwater.gov.in'
    },
    mqtt: {
        broker_url: 'mqtt://localhost:1883'
    },
    backup: {
        enabled: true,
        frequency: 'daily',
        retention_days: 30
    },
    updated_at: new Date().toISOString(),
    updated_by: 'admin_001'
};
// Helper functions
function generateDeviceToken() {
    return Buffer.from(`device_${Date.now()}_${Math.random()}`).toString('base64');
}
function getDeviceStatus(lastSeen) {
    const now = new Date();
    const lastSeenDate = new Date(lastSeen);
    const diffMinutes = (now.getTime() - lastSeenDate.getTime()) / (1000 * 60);
    if (diffMinutes <= 2)
        return 'online';
    if (diffMinutes <= 5)
        return 'intermittent';
    return 'offline';
}
function evaluateRule(rule, metrics) {
    const { metric, operator, value } = rule.condition;
    const metricValue = metrics[metric];
    if (metricValue === undefined)
        return false;
    switch (operator) {
        case '>': return metricValue > value;
        case '<': return metricValue < value;
        case '>=': return metricValue >= value;
        case '<=': return metricValue <= value;
        case '==': return metricValue === value;
        case '!=': return metricValue !== value;
        default: return false;
    }
}
function createAlert(rule, telemetry) {
    return {
        _id: `alert_${Date.now()}`,
        asset_id: telemetry.asset_id,
        device_id: telemetry.device_id,
        village_id: telemetry.village_id,
        rule_id: rule._id,
        title: rule.action.alert_title,
        description: rule.action.alert_description,
        severity: rule.action.severity,
        suggested_action: rule.action.suggested_action,
        status: 'active',
        triggered_at: new Date().toISOString()
    };
}
export async function adminRoutes(fastify) {
    // Admin authentication middleware
    const authenticateAdmin = async (request, reply) => {
        const token = request.headers.authorization?.replace('Bearer ', '');
        if (!token) {
            return reply.status(401).send({ success: false, message: 'No token provided' });
        }
        try {
            const decoded = jwt.verify(token, 'admin-secret-key');
            const admin = adminUsers.find(u => u._id === decoded.userId);
            if (admin) {
                request.admin = admin;
            }
            else {
                return reply.status(401).send({ success: false, message: 'Invalid token' });
            }
        }
        catch (error) {
            return reply.status(401).send({ success: false, message: 'Invalid token' });
        }
    };
    // Admin login
    fastify.post('/login', async (request, reply) => {
        const { email, password } = request.body;
        const admin = adminUsers.find(u => u.email === email && u.password === password);
        if (admin) {
            const token = jwt.sign({ userId: admin._id, email: admin.email, role: admin.role }, 'admin-secret-key', { expiresIn: '24h' });
            const { password: _, ...adminWithoutPassword } = admin;
            return {
                success: true,
                token,
                user: { ...adminWithoutPassword, last_login: new Date().toISOString() }
            };
        }
        return reply.status(401).send({
            success: false,
            message: 'Invalid email or password'
        });
    });
    // Dashboard summary
    fastify.get('/summary', { preHandler: [authenticateAdmin] }, async (request, reply) => {
        const now = new Date();
        const onlineDevices = devices.filter(d => getDeviceStatus(d.last_seen) === 'online');
        const intermittentDevices = devices.filter(d => getDeviceStatus(d.last_seen) === 'intermittent');
        const offlineDevices = devices.filter(d => getDeviceStatus(d.last_seen) === 'offline');
        const totalDevices = devices.length;
        const onlineCount = onlineDevices.length;
        const uptimePercentage = totalDevices > 0 ? (onlineCount / totalDevices) * 100 : 0;
        // Calculate average tank level from latest telemetry
        const latestTelemetry = new Map();
        telemetryData
            .sort((a, b) => new Date(b.ts).getTime() - new Date(a.ts).getTime())
            .forEach(t => {
            if (!latestTelemetry.has(t.device_id)) {
                latestTelemetry.set(t.device_id, t);
            }
        });
        const tankLevels = Array.from(latestTelemetry.values())
            .map(t => t.metrics.tank_level_pct)
            .filter(level => level !== undefined);
        const avgTankLevel = tankLevels.length > 0
            ? tankLevels.reduce((sum, level) => sum + level, 0) / tankLevels.length
            : 0;
        const summary = {
            total_devices: totalDevices,
            online_devices: onlineCount,
            intermittent_devices: intermittentDevices.length,
            offline_devices: offlineDevices.length,
            uptime_percentage: Math.round(uptimePercentage * 100) / 100,
            total_pumps: devices.filter(d => d.asset_id.includes('pump')).length,
            active_alerts: alerts.filter(a => a.status === 'active').length,
            avg_tank_level: Math.round(avgTankLevel * 100) / 100,
            last_updated: now.toISOString()
        };
        return { success: true, data: summary };
    });
    // Device registration
    fastify.post('/devices', { preHandler: [authenticateAdmin] }, async (request, reply) => {
        const { device_id, asset_id, village_id, firmware_version } = request.body;
        // Check if device already exists
        const existingDevice = devices.find(d => d.device_id === device_id);
        if (existingDevice) {
            return reply.status(400).send({
                success: false,
                message: 'Device already registered'
            });
        }
        const device_token = generateDeviceToken();
        const device = {
            _id: `device_${Date.now()}`,
            device_id,
            device_token,
            asset_id,
            village_id,
            firmware_version: firmware_version || 'unknown',
            last_seen: new Date().toISOString(),
            status: 'offline',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        };
        devices.push(device);
        return {
            success: true,
            device_token,
            device
        };
    });
    // Get all devices
    fastify.get('/devices', { preHandler: [authenticateAdmin] }, async (request, reply) => {
        const devicesWithStatus = devices.map(device => ({
            ...device,
            status: getDeviceStatus(device.last_seen)
        }));
        return { success: true, data: devicesWithStatus };
    });
    // Revoke device token
    fastify.delete('/devices/:deviceId', { preHandler: [authenticateAdmin] }, async (request, reply) => {
        const { deviceId } = request.params;
        const deviceIndex = devices.findIndex(d => d.device_id === deviceId);
        if (deviceIndex === -1) {
            return reply.status(404).send({
                success: false,
                message: 'Device not found'
            });
        }
        devices.splice(deviceIndex, 1);
        return { success: true, message: 'Device token revoked' };
    });
    // Get telemetry data
    fastify.get('/telemetry', { preHandler: [authenticateAdmin] }, async (request, reply) => {
        const query = request.query;
        let filteredData = telemetryData;
        if (query.asset_id) {
            filteredData = filteredData.filter(t => t.asset_id === query.asset_id);
        }
        if (query.device_id) {
            filteredData = filteredData.filter(t => t.device_id === query.device_id);
        }
        if (query.village_id) {
            filteredData = filteredData.filter(t => t.village_id === query.village_id);
        }
        if (query.from) {
            const fromDate = new Date(query.from);
            filteredData = filteredData.filter(t => new Date(t.ts) >= fromDate);
        }
        if (query.to) {
            const toDate = new Date(query.to);
            filteredData = filteredData.filter(t => new Date(t.ts) <= toDate);
        }
        // Sort by timestamp descending
        filteredData.sort((a, b) => new Date(b.ts).getTime() - new Date(a.ts).getTime());
        // Apply limit and offset
        const limit = query.limit || 100;
        const offset = query.offset || 0;
        const paginatedData = filteredData.slice(offset, offset + limit);
        return {
            success: true,
            data: paginatedData,
            total: filteredData.length,
            limit,
            offset
        };
    });
    // Create rule
    fastify.post('/rules', { preHandler: [authenticateAdmin] }, async (request, reply) => {
        const ruleData = request.body;
        const rule = {
            _id: `rule_${Date.now()}`,
            ...ruleData,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        };
        rules.push(rule);
        return { success: true, data: rule };
    });
    // Get all rules
    fastify.get('/rules', { preHandler: [authenticateAdmin] }, async (request, reply) => {
        return { success: true, data: rules };
    });
    // Update rule
    fastify.put('/rules/:ruleId', { preHandler: [authenticateAdmin] }, async (request, reply) => {
        const { ruleId } = request.params;
        const updates = request.body;
        const ruleIndex = rules.findIndex(r => r._id === ruleId);
        if (ruleIndex === -1) {
            return reply.status(404).send({
                success: false,
                message: 'Rule not found'
            });
        }
        rules[ruleIndex] = {
            ...rules[ruleIndex],
            ...updates,
            updated_at: new Date().toISOString()
        };
        return { success: true, data: rules[ruleIndex] };
    });
    // Test rule
    fastify.post('/rules/test', { preHandler: [authenticateAdmin] }, async (request, reply) => {
        const { rule_id, sample_metrics } = request.body;
        const rule = rules.find(r => r._id === rule_id);
        if (!rule) {
            return reply.status(404).send({
                success: false,
                message: 'Rule not found'
            });
        }
        const triggered = evaluateRule(rule, sample_metrics);
        return {
            success: true,
            data: {
                rule_id,
                triggered,
                sample_metrics,
                condition: rule.condition,
                action: triggered ? rule.action : null
            }
        };
    });
    // Get alerts
    fastify.get('/alerts', { preHandler: [authenticateAdmin] }, async (request, reply) => {
        const query = request.query;
        let filteredAlerts = alerts;
        if (query.asset_id) {
            filteredAlerts = filteredAlerts.filter(a => a.asset_id === query.asset_id);
        }
        if (query.village_id) {
            filteredAlerts = filteredAlerts.filter(a => a.village_id === query.village_id);
        }
        if (query.severity) {
            filteredAlerts = filteredAlerts.filter(a => a.severity === query.severity);
        }
        if (query.status) {
            filteredAlerts = filteredAlerts.filter(a => a.status === query.status);
        }
        // Sort by triggered_at descending
        filteredAlerts.sort((a, b) => new Date(b.triggered_at).getTime() - new Date(a.triggered_at).getTime());
        return { success: true, data: filteredAlerts };
    });
    // Acknowledge alert
    fastify.post('/alerts/:alertId/acknowledge', { preHandler: [authenticateAdmin] }, async (request, reply) => {
        const { alertId } = request.params;
        const { notes, assigned_to } = request.body;
        const alertIndex = alerts.findIndex(a => a._id === alertId);
        if (alertIndex === -1) {
            return reply.status(404).send({
                success: false,
                message: 'Alert not found'
            });
        }
        alerts[alertIndex] = {
            ...alerts[alertIndex],
            status: 'acknowledged',
            acknowledged_at: new Date().toISOString(),
            acknowledged_by: request.admin._id,
            assigned_to,
            notes
        };
        return { success: true, data: alerts[alertIndex] };
    });
    // Send command to device
    fastify.post('/commands/:deviceId', { preHandler: [authenticateAdmin] }, async (request, reply) => {
        const { deviceId } = request.params;
        const { command } = request.body;
        const device = devices.find(d => d.device_id === deviceId);
        if (!device) {
            return reply.status(404).send({
                success: false,
                message: 'Device not found'
            });
        }
        const adminCommand = {
            _id: `cmd_${Date.now()}`,
            device_id: deviceId,
            command,
            sent_at: new Date().toISOString(),
            sent_by: request.admin._id,
            status: 'pending'
        };
        commands.push(adminCommand);
        // In a real implementation, this would publish to MQTT
        // For demo, we'll simulate command sending
        setTimeout(() => {
            const cmdIndex = commands.findIndex(c => c._id === adminCommand._id);
            if (cmdIndex !== -1) {
                commands[cmdIndex] = {
                    ...commands[cmdIndex],
                    status: 'sent'
                };
            }
        }, 1000);
        return { success: true, data: adminCommand };
    });
    // Generate report
    fastify.get('/reports', { preHandler: [authenticateAdmin] }, async (request, reply) => {
        const query = request.query;
        // For demo, return sample report data
        const reportData = {
            asset_id: query.asset_id,
            village_id: query.village_id,
            from: query.from,
            to: query.to,
            format: query.format,
            telemetry_count: telemetryData.length,
            alerts_count: alerts.length,
            generated_at: new Date().toISOString(),
            download_url: `/api/admin/reports/download/${Date.now()}.${query.format}`
        };
        return { success: true, data: reportData };
    });
    // Seed demo data
    fastify.post('/seed-demo', { preHandler: [authenticateAdmin] }, async (request, reply) => {
        // Clear existing data
        devices.length = 0;
        telemetryData.length = 0;
        alerts.length = 0;
        rules.length = 0;
        // Seed devices
        const demoDevices = [
            {
                _id: 'device_001',
                device_id: 'esp32-pump-01',
                device_token: generateDeviceToken(),
                asset_id: 'asset-pump-01',
                village_id: 'v-001',
                firmware_version: 'v1.0.2',
                last_seen: new Date().toISOString(),
                status: 'online',
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            },
            {
                _id: 'device_002',
                device_id: 'esp32-tank-01',
                device_token: generateDeviceToken(),
                asset_id: 'asset-tank-01',
                village_id: 'v-001',
                firmware_version: 'v1.0.2',
                last_seen: new Date(Date.now() - 3 * 60 * 1000).toISOString(), // 3 minutes ago
                status: 'intermittent',
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            },
            {
                _id: 'device_003',
                device_id: 'esp32-kiosk-01',
                device_token: generateDeviceToken(),
                asset_id: 'asset-kiosk-01',
                village_id: 'v-001',
                firmware_version: 'v1.0.1',
                last_seen: new Date(Date.now() - 10 * 60 * 1000).toISOString(), // 10 minutes ago
                status: 'offline',
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            }
        ];
        devices.push(...demoDevices);
        // Seed rules
        const demoRules = [
            {
                _id: 'rule_001',
                name: 'Pump Overload Alert',
                condition: {
                    metric: 'pump_current_a',
                    operator: '>',
                    value: 2.5,
                    debounce_seconds: 30
                },
                action: {
                    alert_title: 'Pump Overload Detected',
                    alert_description: 'Pump current exceeds safe operating threshold',
                    severity: 'high',
                    suggested_action: 'Check pump for blockages or mechanical issues'
                },
                enabled: true,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            },
            {
                _id: 'rule_002',
                name: 'Low Tank Level',
                condition: {
                    metric: 'tank_level_pct',
                    operator: '<',
                    value: 30,
                    debounce_seconds: 600
                },
                action: {
                    alert_title: 'Low Tank Level',
                    alert_description: 'Water tank level is critically low',
                    severity: 'critical',
                    suggested_action: 'Activate backup pumps or check supply line'
                },
                enabled: true,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            },
            {
                _id: 'rule_003',
                name: 'Water Quality Alert',
                condition: {
                    metric: 'turbidity_ntu',
                    operator: '>',
                    value: 5,
                    debounce_seconds: 60
                },
                action: {
                    alert_title: 'Water Quality Issue',
                    alert_description: 'High turbidity detected in water supply',
                    severity: 'medium',
                    suggested_action: 'Check filtration system and water source'
                },
                enabled: true,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            }
        ];
        rules.push(...demoRules);
        // Generate sample telemetry data
        const now = new Date();
        for (let i = 0; i < 100; i++) {
            const timestamp = new Date(now.getTime() - i * 5 * 60 * 1000); // Every 5 minutes
            demoDevices.forEach(device => {
                const telemetry = {
                    device_id: device.device_id,
                    village_id: device.village_id,
                    asset_id: device.asset_id,
                    ts: timestamp.toISOString(),
                    metrics: {
                        tank_level_pct: Math.max(20, Math.min(95, 70 + Math.random() * 20 - 10)),
                        flow_lpm: Math.max(0, 25 + Math.random() * 10 - 5),
                        pump_current_a: Math.max(0.5, 1.8 + Math.random() * 0.4 - 0.2),
                        turbidity_ntu: Math.max(0.1, 2 + Math.random() * 2),
                        voltage_v: Math.max(11, 12.1 + Math.random() * 0.8 - 0.4),
                        rssi_dbm: Math.max(-90, -67 + Math.random() * 20 - 10)
                    },
                    firmware: device.firmware_version,
                    _id: `telemetry_${device.device_id}_${timestamp.getTime()}`
                };
                telemetryData.push(telemetry);
                // Check rules and generate alerts
                rules.forEach(rule => {
                    if (rule.enabled && evaluateRule(rule, telemetry.metrics)) {
                        // Randomly generate some alerts for demo
                        if (Math.random() < 0.1) { // 10% chance
                            const alert = createAlert(rule, telemetry);
                            alerts.push(alert);
                        }
                    }
                });
            });
        }
        return {
            success: true,
            data: {
                devices_created: demoDevices.length,
                rules_created: demoRules.length,
                telemetry_points: telemetryData.length,
                alerts_generated: alerts.length
            }
        };
    });
    // Simulate alert for demo
    fastify.post('/simulate-alert', { preHandler: [authenticateAdmin] }, async (request, reply) => {
        const { device_id, rule_id } = request.body;
        const device = devices.find(d => d.device_id === device_id);
        const rule = rules.find(r => r._id === rule_id);
        if (!device || !rule) {
            return reply.status(400).send({
                success: false,
                message: 'Device or rule not found'
            });
        }
        // Create simulated telemetry that triggers the rule
        const simulatedTelemetry = {
            device_id: device.device_id,
            village_id: device.village_id,
            asset_id: device.asset_id,
            ts: new Date().toISOString(),
            metrics: {
                tank_level_pct: rule.condition.metric === 'tank_level_pct' ? rule.condition.value - 5 : 70,
                flow_lpm: 25,
                pump_current_a: rule.condition.metric === 'pump_current_a' ? rule.condition.value + 0.5 : 1.8,
                turbidity_ntu: rule.condition.metric === 'turbidity_ntu' ? rule.condition.value + 2 : 2,
                voltage_v: 12.1,
                rssi_dbm: -67
            },
            firmware: device.firmware_version
        };
        const alert = createAlert(rule, simulatedTelemetry);
        alerts.push(alert);
        return { success: true, data: alert };
    });
    // Settings endpoints
    fastify.get('/settings', { preHandler: [authenticateAdmin] }, async (request, reply) => {
        return { success: true, data: settings };
    });
    fastify.put('/settings', { preHandler: [authenticateAdmin] }, async (request, reply) => {
        const updates = request.body;
        settings = {
            ...settings,
            ...updates,
            updated_at: new Date().toISOString(),
            updated_by: request.admin._id
        };
        return { success: true, data: settings };
    });
}
// Export functions for external access
export { devices, telemetryData, rules, alerts, commands, evaluateRule, createAlert, getDeviceStatus };

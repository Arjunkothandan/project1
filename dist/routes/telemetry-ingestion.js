import { devices, telemetryData, rules, alerts, evaluateRule, createAlert, getDeviceStatus } from './admin.js';
export async function telemetryIngestionRoutes(fastify) {
    // Device token authentication middleware
    const authenticateDevice = async (request, reply) => {
        const token = request.headers.authorization?.replace('Bearer ', '');
        if (!token) {
            return reply.status(401).send({ success: false, message: 'No device token provided' });
        }
        const device = devices.find(d => d.device_token === token);
        if (!device) {
            return reply.status(401).send({ success: false, message: 'Invalid device token' });
        }
        request.device = device;
    };
    // Telemetry ingestion endpoint
    fastify.post('/telemetry', { preHandler: [authenticateDevice] }, async (request, reply) => {
        const telemetry = request.body;
        const device = request.device;
        // Validate required fields
        if (!telemetry.device_id || !telemetry.village_id || !telemetry.asset_id || !telemetry.ts || !telemetry.metrics) {
            return reply.status(400).send({
                success: false,
                message: 'Missing required telemetry fields'
            });
        }
        // Ensure device_id matches authenticated device
        if (telemetry.device_id !== device.device_id) {
            return reply.status(403).send({
                success: false,
                message: 'Device ID mismatch'
            });
        }
        // Add unique ID and store telemetry
        const telemetryWithId = {
            ...telemetry,
            _id: `telemetry_${device.device_id}_${Date.now()}`
        };
        telemetryData.push(telemetryWithId);
        // Keep only last 1000 telemetry points per device to manage memory
        const deviceTelemetry = telemetryData.filter(t => t.device_id === device.device_id);
        if (deviceTelemetry.length > 1000) {
            const excessCount = deviceTelemetry.length - 1000;
            const oldestTelemetry = deviceTelemetry
                .sort((a, b) => new Date(a.ts).getTime() - new Date(b.ts).getTime())
                .slice(0, excessCount);
            oldestTelemetry.forEach(t => {
                const index = telemetryData.findIndex(td => td._id === t._id);
                if (index !== -1) {
                    telemetryData.splice(index, 1);
                }
            });
        }
        // Update device last seen and status
        const deviceIndex = devices.findIndex(d => d.device_id === device.device_id);
        if (deviceIndex !== -1) {
            devices[deviceIndex] = {
                ...devices[deviceIndex],
                last_seen: new Date().toISOString(),
                status: 'online',
                updated_at: new Date().toISOString()
            };
        }
        // Process rules and generate alerts
        const triggeredRules = rules.filter(rule => {
            if (!rule.enabled)
                return false;
            // Check if rule applies to this asset (global rules have no asset_id)
            if (rule.asset_id && rule.asset_id !== telemetry.asset_id)
                return false;
            return evaluateRule(rule, telemetry.metrics);
        });
        const newAlerts = triggeredRules.map(rule => createAlert(rule, telemetryWithId));
        alerts.push(...newAlerts);
        // Broadcast telemetry via WebSocket (if WebSocket is available)
        if (fastify.websocketServer) {
            const wsMessage = {
                type: 'telemetry',
                payload: telemetryWithId,
                timestamp: new Date().toISOString()
            };
            fastify.websocketServer.clients.forEach((client) => {
                if (client.readyState === 1) { // WebSocket.OPEN
                    client.send(JSON.stringify(wsMessage));
                }
            });
        }
        // Broadcast alerts via WebSocket
        if (newAlerts.length > 0 && fastify.websocketServer) {
            newAlerts.forEach(alert => {
                const wsMessage = {
                    type: 'alert',
                    payload: alert,
                    timestamp: new Date().toISOString()
                };
                fastify.websocketServer.clients.forEach((client) => {
                    if (client.readyState === 1) {
                        client.send(JSON.stringify(wsMessage));
                    }
                });
            });
        }
        console.log(`📊 Telemetry received from ${device.device_id}:`, {
            metrics: telemetry.metrics,
            alerts_triggered: newAlerts.length
        });
        return {
            success: true,
            data: {
                telemetry_id: telemetryWithId._id,
                alerts_triggered: newAlerts.length,
                device_status: getDeviceStatus(devices[deviceIndex].last_seen)
            }
        };
    });
    // Health check for devices
    fastify.get('/health', async (request, reply) => {
        return {
            success: true,
            timestamp: new Date().toISOString(),
            message: 'Telemetry service is running'
        };
    });
    // Device status update (for command acknowledgments)
    fastify.post('/command-ack', { preHandler: [authenticateDevice] }, async (request, reply) => {
        const { command_id, response, status } = request.body;
        const device = request.device;
        // Broadcast command response via WebSocket
        if (fastify.websocketServer) {
            const wsMessage = {
                type: 'command_response',
                payload: {
                    command_id,
                    device_id: device.device_id,
                    response,
                    status
                },
                timestamp: new Date().toISOString()
            };
            fastify.websocketServer.clients.forEach((client) => {
                if (client.readyState === 1) {
                    client.send(JSON.stringify(wsMessage));
                }
            });
        }
        console.log(`📨 Command acknowledgment from ${device.device_id}:`, {
            command_id,
            status,
            response
        });
        return {
            success: true,
            message: 'Command acknowledgment received'
        };
    });
}

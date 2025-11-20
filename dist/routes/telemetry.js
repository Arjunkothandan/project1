const telemetryRoutes = async function (fastify) {
    const db = fastify.db;
    const io = fastify.io;
    // HTTP endpoint for telemetry submission
    fastify.post('/', async (request, reply) => {
        const submission = request.body;
        const { asset_id, device_id, measurements, device_token, timestamp } = submission;
        // Validate device token (simple validation for demo)
        const validTokens = ['device_token_123', 'pump_token_456', 'tank_token_789'];
        if (!validTokens.includes(device_token)) {
            return reply.code(401).send({ success: false, message: 'Invalid device token' });
        }
        try {
            // Get asset to determine village_id
            const asset = await db.getAsset(asset_id);
            if (!asset) {
                return reply.code(404).send({ success: false, message: 'Asset not found' });
            }
            // Save telemetry data
            const telemetryData = {
                asset_id,
                village_id: asset.village_id,
                device_id,
                timestamp: timestamp || new Date().toISOString(),
                measurements
            };
            const savedTelemetry = await db.saveTelemetry(telemetryData);
            // Broadcast to WebSocket clients
            io.to(`telemetry_${asset_id}`).emit('telemetry_update', {
                type: 'telemetry_update',
                payload: savedTelemetry,
                timestamp: new Date().toISOString()
            });
            // Check for alerts based on telemetry data
            await checkAndCreateAlerts(savedTelemetry, db, io);
            return { success: true, data: savedTelemetry };
        }
        catch (error) {
            fastify.log.error(error);
            return reply.code(500).send({ success: false, message: 'Failed to save telemetry' });
        }
    });
    // Get telemetry data for specific asset
    fastify.get('/:assetId', async (request, reply) => {
        const { assetId } = request.params;
        const { limit } = request.query;
        try {
            const telemetryHistory = await db.getTelemetryHistory(assetId, limit ? parseInt(limit) : 100);
            return { success: true, data: telemetryHistory };
        }
        catch (error) {
            fastify.log.error(error);
            return reply.code(500).send({ success: false, message: 'Failed to fetch telemetry' });
        }
    });
    // Get latest telemetry for specific asset
    fastify.get('/:assetId/latest', async (request, reply) => {
        const { assetId } = request.params;
        try {
            const latestTelemetry = await db.getLatestTelemetry(assetId);
            if (!latestTelemetry) {
                return reply.code(404).send({ success: false, message: 'No telemetry data found' });
            }
            return { success: true, data: latestTelemetry };
        }
        catch (error) {
            fastify.log.error(error);
            return reply.code(500).send({ success: false, message: 'Failed to fetch latest telemetry' });
        }
    });
};
// Helper function to check for alerts based on telemetry data
async function checkAndCreateAlerts(telemetry, db, io) {
    const { measurements, asset_id, village_id } = telemetry;
    // Rule 1: Pump current spike (>20% baseline)
    if (measurements.pump_current && measurements.pump_current > 12) { // Assuming baseline is 10A
        const alert = await db.createAlert({
            asset_id,
            village_id,
            type: 'pump_failure',
            severity: 'high',
            title: 'High Pump Current Detected',
            description: `Pump current (${measurements.pump_current}A) exceeds normal operating range`,
            status: 'active'
        });
        io.emit('alert_created', {
            type: 'alert_created',
            payload: alert,
            timestamp: new Date().toISOString()
        });
    }
    // Rule 2: Low tank level
    if (measurements.tank_level && measurements.tank_level < 20) {
        const alert = await db.createAlert({
            asset_id,
            village_id,
            type: 'tank_empty',
            severity: measurements.tank_level < 10 ? 'critical' : 'high',
            title: 'Low Tank Level',
            description: `Tank level (${measurements.tank_level}%) is critically low`,
            status: 'active'
        });
        io.emit('alert_created', {
            type: 'alert_created',
            payload: alert,
            timestamp: new Date().toISOString()
        });
    }
    // Rule 3: Low pressure
    if (measurements.pressure && measurements.pressure < 200) { // Assuming 200 kPa is minimum
        const alert = await db.createAlert({
            asset_id,
            village_id,
            type: 'low_pressure',
            severity: 'medium',
            title: 'Low Water Pressure',
            description: `Water pressure (${measurements.pressure} kPa) is below optimal range`,
            status: 'active'
        });
        io.emit('alert_created', {
            type: 'alert_created',
            payload: alert,
            timestamp: new Date().toISOString()
        });
    }
    // Rule 4: Water quality issues
    if (measurements.ph_level && (measurements.ph_level < 6.5 || measurements.ph_level > 8.5)) {
        const alert = await db.createAlert({
            asset_id,
            village_id,
            type: 'water_quality',
            severity: 'high',
            title: 'Water Quality Alert',
            description: `pH level (${measurements.ph_level}) is outside safe range (6.5-8.5)`,
            status: 'active'
        });
        io.emit('alert_created', {
            type: 'alert_created',
            payload: alert,
            timestamp: new Date().toISOString()
        });
    }
}
export { telemetryRoutes };

const alertRoutes = async function (fastify) {
    const db = fastify.db;
    const io = fastify.io;
    // Get alerts (optionally filtered by status or asset)
    fastify.get('/', async (request, reply) => {
        const { status, asset_id, village_id } = request.query;
        try {
            let alerts = await db.getAlerts(status, asset_id);
            // Filter by village if specified
            if (village_id) {
                alerts = alerts.filter((alert) => alert.village_id === village_id);
            }
            return { success: true, data: alerts };
        }
        catch (error) {
            fastify.log.error(error);
            return reply.code(500).send({ success: false, message: 'Failed to fetch alerts' });
        }
    });
    // Get specific alert
    fastify.get('/:id', async (request, reply) => {
        const { id } = request.params;
        try {
            // For simplicity, we'll get all alerts and find the one
            // In production, you'd want a direct get method
            const alerts = await db.getAlerts();
            const alert = alerts.find((a) => a._id === id);
            if (!alert) {
                return reply.code(404).send({ success: false, message: 'Alert not found' });
            }
            return { success: true, data: alert };
        }
        catch (error) {
            fastify.log.error(error);
            return reply.code(500).send({ success: false, message: 'Failed to fetch alert' });
        }
    });
    // Create new alert (manual)
    fastify.post('/', async (request, reply) => {
        const alertData = request.body;
        try {
            const alert = await db.createAlert(alertData);
            // Broadcast alert to WebSocket clients
            io.emit('alert_created', {
                type: 'alert_created',
                payload: alert,
                timestamp: new Date().toISOString()
            });
            return reply.code(201).send({ success: true, data: alert });
        }
        catch (error) {
            fastify.log.error(error);
            return reply.code(500).send({ success: false, message: 'Failed to create alert' });
        }
    });
    // Update alert (acknowledge or resolve)
    fastify.patch('/:id', async (request, reply) => {
        const { id } = request.params;
        const updateData = request.body;
        try {
            // Get all alerts and find the one to update
            const alerts = await db.getAlerts();
            const existingAlert = alerts.find((a) => a._id === id);
            if (!existingAlert) {
                return reply.code(404).send({ success: false, message: 'Alert not found' });
            }
            // Update specific fields
            const updatedAlert = { ...existingAlert, ...updateData };
            // If resolving, add resolved timestamp
            if (updateData.status === 'resolved' && !updatedAlert.resolved_at) {
                updatedAlert.resolved_at = new Date().toISOString();
            }
            const result = await db.updateAlert(updatedAlert);
            // Broadcast alert update
            if (updateData.status === 'resolved') {
                io.emit('alert_resolved', {
                    type: 'alert_resolved',
                    payload: result,
                    timestamp: new Date().toISOString()
                });
            }
            return { success: true, data: result };
        }
        catch (error) {
            fastify.log.error(error);
            return reply.code(500).send({ success: false, message: 'Failed to update alert' });
        }
    });
    // Get active alerts summary
    fastify.get('/summary/active', async (request, reply) => {
        const { village_id } = request.query;
        try {
            let alerts = await db.getAlerts('active');
            if (village_id) {
                alerts = alerts.filter((alert) => alert.village_id === village_id);
            }
            const summary = {
                total: alerts.length,
                critical: alerts.filter((a) => a.severity === 'critical').length,
                high: alerts.filter((a) => a.severity === 'high').length,
                medium: alerts.filter((a) => a.severity === 'medium').length,
                low: alerts.filter((a) => a.severity === 'low').length,
                by_type: alerts.reduce((acc, alert) => {
                    acc[alert.type] = (acc[alert.type] || 0) + 1;
                    return acc;
                }, {})
            };
            return { success: true, data: summary };
        }
        catch (error) {
            fastify.log.error(error);
            return reply.code(500).send({ success: false, message: 'Failed to fetch alert summary' });
        }
    });
};
export { alertRoutes };

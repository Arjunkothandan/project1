const assetRoutes = async function (fastify) {
    const db = fastify.db;
    // Get all assets (optionally filtered by village)
    fastify.get('/', async (request, reply) => {
        const { village_id } = request.query;
        try {
            const assets = await db.getAssets(village_id);
            return { success: true, data: assets };
        }
        catch (error) {
            fastify.log.error(error);
            return reply.code(500).send({ success: false, message: 'Failed to fetch assets' });
        }
    });
    // Get specific asset
    fastify.get('/:id', async (request, reply) => {
        const { id } = request.params;
        try {
            const asset = await db.getAsset(id);
            if (!asset) {
                return reply.code(404).send({ success: false, message: 'Asset not found' });
            }
            return { success: true, data: asset };
        }
        catch (error) {
            fastify.log.error(error);
            return reply.code(500).send({ success: false, message: 'Failed to fetch asset' });
        }
    });
    // Create new asset
    fastify.post('/', async (request, reply) => {
        const assetData = request.body;
        try {
            const asset = await db.createAsset(assetData);
            return reply.code(201).send({ success: true, data: asset });
        }
        catch (error) {
            fastify.log.error(error);
            return reply.code(500).send({ success: false, message: 'Failed to create asset' });
        }
    });
    // Update asset
    fastify.put('/:id', async (request, reply) => {
        const { id } = request.params;
        const updateData = request.body;
        try {
            const existingAsset = await db.getAsset(id);
            if (!existingAsset) {
                return reply.code(404).send({ success: false, message: 'Asset not found' });
            }
            const updatedAsset = await db.updateAsset({ ...existingAsset, ...updateData });
            return { success: true, data: updatedAsset };
        }
        catch (error) {
            fastify.log.error(error);
            return reply.code(500).send({ success: false, message: 'Failed to update asset' });
        }
    });
    // Get latest telemetry for asset
    fastify.get('/:id/latest', async (request, reply) => {
        const { id } = request.params;
        try {
            const telemetry = await db.getLatestTelemetry(id);
            if (!telemetry) {
                return reply.code(404).send({ success: false, message: 'No telemetry data found' });
            }
            return { success: true, data: telemetry };
        }
        catch (error) {
            fastify.log.error(error);
            return reply.code(500).send({ success: false, message: 'Failed to fetch telemetry' });
        }
    });
    // Get telemetry history for asset
    fastify.get('/:id/telemetry', async (request, reply) => {
        const { id } = request.params;
        const { limit } = request.query;
        try {
            const telemetryHistory = await db.getTelemetryHistory(id, limit ? parseInt(limit) : 100);
            return { success: true, data: telemetryHistory };
        }
        catch (error) {
            fastify.log.error(error);
            return reply.code(500).send({ success: false, message: 'Failed to fetch telemetry history' });
        }
    });
    // Demo assets creation endpoint
    fastify.post('/demo', async (request, reply) => {
        const demoAssets = [
            {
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
                status: 'active'
            },
            {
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
                status: 'active'
            },
            {
                type: 'meter',
                name: 'Flow Meter - Main Line',
                village_id: 'village1',
                location: { lat: 28.6149, lng: 77.2100 },
                metadata: {
                    installation_date: '2023-01-20',
                    manufacturer: 'FlowTech',
                    model: 'FT-200'
                },
                status: 'active'
            }
        ];
        const createdAssets = [];
        for (const assetData of demoAssets) {
            const asset = await db.createAsset(assetData);
            createdAssets.push(asset);
        }
        return {
            success: true,
            message: `Created ${createdAssets.length} demo assets`,
            data: createdAssets
        };
    });
};
export { assetRoutes };

import fastify from 'fastify'
import cors from '@fastify/cors'
import websocket from '@fastify/websocket'
import { Server as SocketIOServer } from 'socket.io'
import dotenv from 'dotenv'
import { authRoutes } from './routes/auth'
import { assetRoutes } from './routes/assets'
import { telemetryRoutes } from './routes/telemetry'
import { alertRoutes } from './routes/alerts'
import { reportRoutes } from './routes/reports'
import { sensorRoutes } from './routes/sensors'
import { DatabaseService } from './services/database'
import { InMemoryDatabaseService } from './services/memory-database'

dotenv.config()

// Initialize application
const initializeApp = async () => {
  const app = fastify({ logger: true })

  // Register CORS
  await app.register(cors, {
    origin: true, // Allow all origins in development
    credentials: true
  })

  // Register WebSocket support
  await app.register(websocket)

  // Initialize database service - use in-memory for development
  const dbService = process.env.NODE_ENV === 'production' 
    ? new DatabaseService()
    : new InMemoryDatabaseService()
    
  await dbService.initialize()

  // Add database to app instance as any to avoid type conflicts
  ;(app as any).db = dbService

  // Initialize Socket.IO
  const io = new SocketIOServer(app.server, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  })

  // Add Socket.IO to app instance as any to avoid type conflicts
  ;(app as any).io = io

  // Socket.IO connection handling
  io.on('connection', (socket) => {
    app.log.info(`Client connected: ${socket.id}`)
    
    socket.on('subscribe_telemetry', (assetId: string) => {
      socket.join(`telemetry_${assetId}`)
      app.log.info(`Client ${socket.id} subscribed to telemetry for asset ${assetId}`)
    })
    
    socket.on('unsubscribe_telemetry', (assetId: string) => {
      socket.leave(`telemetry_${assetId}`)
      app.log.info(`Client ${socket.id} unsubscribed from telemetry for asset ${assetId}`)
    })
    
    socket.on('disconnect', () => {
      app.log.info(`Client disconnected: ${socket.id}`)
    })
  })

  // Register routes
  await app.register(authRoutes, { prefix: '/api/auth' })
  await app.register(assetRoutes, { prefix: '/api/assets' })
  await app.register(telemetryRoutes, { prefix: '/api/telemetry' })
  await app.register(alertRoutes, { prefix: '/api/alerts' })
  await app.register(reportRoutes, { prefix: '/api' })
  await app.register(sensorRoutes, { prefix: '/api' })

  // Health check
  app.get('/health', async () => {
    return { status: 'ok', timestamp: new Date().toISOString() }
  })

  return app
}

// Start server
const start = async () => {
  try {
    const app = await initializeApp()
    const port = 4000
  await app.listen({ port, host: '0.0.0.0' })
    app.log.info(`Server running on port ${port}`)
    
    // Graceful shutdown handlers
    const gracefulShutdown = async (signal: string) => {
      app.log.info(`${signal} received, shutting down gracefully`)
      await app.close()
      process.exit(0)
    }
    
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'))
    process.on('SIGINT', () => gracefulShutdown('SIGINT'))
    
  } catch (err) {
    console.error('Failed to start server:', err)
    process.exit(1)
  }
}

start()

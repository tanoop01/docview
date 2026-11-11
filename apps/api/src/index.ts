import mongoose from 'mongoose';
import { createApp } from './app';
import { env } from './config/env';

async function start() {
  const app = createApp();

  // Connect MongoDB (optional in local dev, graceful fallback if offline)
  try {
    await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 2000 });
    console.log('[DocView API] Connected to MongoDB database successfully.');
  } catch (err) {
    console.warn('[DocView API] MongoDB not reachable at', env.MONGODB_URI, '- using in-memory store for sessions.');
  }

  const server = app.listen(env.PORT, () => {
    console.log(`[DocView API] Server running on http://localhost:${env.PORT}`);
    console.log(`[DocView API] OpenAPI Docs available at http://localhost:${env.PORT}/api/docs`);
  });

  const shutdown = async () => {
    console.log('[DocView API] Shutting down gracefully...');
    server.close(async () => {
      try {
        await mongoose.connection.close();
      } catch {
        // Ignore
      }
      process.exit(0);
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

start();

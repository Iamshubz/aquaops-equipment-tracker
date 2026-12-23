import express from 'express';
import type { PrismaClient } from '@prisma/client';
import { createAuthRouter } from './auth/auth.routes.js';
import { env } from './config/env.js';
import { createEquipmentRouter } from './equipment/equipment.routes.js';
import type { EquipmentPublisher } from './equipment/equipment.service.js';
import { errorHandler } from './middleware/error-handler.js';
import { notFoundHandler } from './middleware/not-found.js';
import { createUsersRouter } from './users/users.routes.js';

export function createApp(
  database: PrismaClient,
  publish: EquipmentPublisher,
  disconnectSession: (sessionId: string) => void,
  disconnectUser: (userId: string) => void = () => undefined,
) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  const allowedOrigins = new Set(
    env.CORS_ORIGIN.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  );
  app.use((req, res, next) => {
    const origin = req.header('origin');
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Authorization, Content-Type',
      );
      res.setHeader(
        'Access-Control-Allow-Methods',
        'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      );
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/health', async (_req, res) => {
    try {
      await database.$queryRaw`SELECT 1`;
      res.json({ status: 'ok', database: 'connected' });
    } catch {
      res.status(503).json({ status: 'unavailable', database: 'disconnected' });
    }
  });

  app.use('/api/auth', createAuthRouter(database, disconnectSession));
  app.use('/api/users', createUsersRouter(database, disconnectUser));
  app.use('/api', createEquipmentRouter(database, publish));
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

export { env };

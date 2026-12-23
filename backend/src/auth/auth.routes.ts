import { Router } from 'express';
import type { PrismaClient } from '@prisma/client';
import { AppError } from '../errors/app-error.js';
import { parseInput } from '../errors/parse-input.js';
import { createAuthenticationMiddleware } from './auth.middleware.js';
import { login, register } from './auth.service.js';
import { loginSchema, registerSchema } from './auth.schemas.js';
import type { AuthenticatedUser } from './auth.types.js';

export function createAuthRouter(
  database: PrismaClient,
  disconnectSession: (sessionId: string) => void,
): Router {
  const router = Router();
  const authenticate = createAuthenticationMiddleware(database);

  router.post('/login', async (req, res) => {
    const input = parseInput(loginSchema, req.body);
    const result = await login(database, input.email, input.password);
    res.status(200).json(result);
  });

  router.post('/register', async (req, res) => {
    const input = parseInput(registerSchema, req.body);
    const result = await register(
      database,
      input.name,
      input.email,
      input.password,
    );
    res.status(201).json(result);
  });

  router.get('/me', authenticate, (_req, res) => {
    const user = res.locals.user as AuthenticatedUser | undefined;
    if (!user) {
      throw new AppError(
        401,
        'UNAUTHENTICATED',
        'A valid access token is required.',
      );
    }
    res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    });
  });

  router.post('/logout', authenticate, async (_req, res) => {
    const user = res.locals.user as AuthenticatedUser | undefined;
    if (!user) {
      throw new AppError(
        401,
        'UNAUTHENTICATED',
        'A valid access token is required.',
      );
    }
    await database.session.updateMany({
      where: { id: user.sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    disconnectSession(user.sessionId);
    res.status(204).end();
  });

  return router;
}

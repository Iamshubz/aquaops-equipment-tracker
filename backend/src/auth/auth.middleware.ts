import type { RequestHandler } from 'express';
import type { PrismaClient } from '@prisma/client';
import { AppError } from '../errors/app-error.js';
import { resolveToken } from './auth.service.js';
import type { AuthenticatedUser, UserRole } from './auth.types.js';

export function createAuthenticationMiddleware(
  database: PrismaClient,
): RequestHandler {
  return async (req, res, next) => {
    const authorization = req.header('authorization');
    const match = authorization?.match(/^Bearer\s+(.+)$/i);
    if (!match?.[1]) {
      next(
        new AppError(
          401,
          'UNAUTHENTICATED',
          'A valid access token is required.',
        ),
      );
      return;
    }

    try {
      res.locals.user = await resolveToken(database, match[1]);
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requireRole(role: UserRole): RequestHandler {
  return (_req, res, next) => {
    const user = res.locals.user as AuthenticatedUser | undefined;
    if (!user) {
      next(
        new AppError(
          401,
          'UNAUTHENTICATED',
          'A valid access token is required.',
        ),
      );
      return;
    }
    if (user.role !== role) {
      next(
        new AppError(
          403,
          'FORBIDDEN',
          'Administrator permissions are required for this action.',
        ),
      );
      return;
    }
    next();
  };
}

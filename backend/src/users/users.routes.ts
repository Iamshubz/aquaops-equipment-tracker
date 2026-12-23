import { Router } from 'express';
import type { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import {
  createAuthenticationMiddleware,
  requireRole,
} from '../auth/auth.middleware.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { AppError } from '../errors/app-error.js';
import { parseInput } from '../errors/parse-input.js';

const userIdSchema = z.uuid('User ID must be a valid UUID.');
const updateRoleSchema = z
  .object({
    role: z.enum(['ADMIN', 'USER']),
  })
  .strict();

export function createUsersRouter(
  database: PrismaClient,
  disconnectUser: (userId: string) => void,
): Router {
  const router = Router();
  const authenticate = createAuthenticationMiddleware(database);

  router.use(authenticate, requireRole('ADMIN'));

  router.get('/', async (_req, res) => {
    const users = await database.user.findMany({
      orderBy: [{ createdAt: 'asc' }],
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            updatedEquipment: true,
          },
        },
      },
    });

    res.json({
      data: users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        createdAt: u.createdAt.toISOString(),
        updatedAt: u.updatedAt.toISOString(),
        updatedEquipmentCount: u._count.updatedEquipment,
      })),
    });
  });

  router.patch('/:id/role', async (req, res) => {
    const currentAdmin = res.locals.user as AuthenticatedUser | undefined;
    const id = parseInput(userIdSchema, req.params.id);
    const input = parseInput(updateRoleSchema, req.body);

    if (currentAdmin && currentAdmin.id === id && input.role !== 'ADMIN') {
      throw new AppError(
        400,
        'CANNOT_CHANGE_OWN_ROLE',
        'You cannot remove administrator access from your own account.',
      );
    }

    const existing = await database.user.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User account was not found.');
    }

    const updated = await database.user.update({
      where: { id },
      data: { role: input.role },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            updatedEquipment: true,
          },
        },
      },
    });

    res.json({
      id: updated.id,
      name: updated.name,
      email: updated.email,
      role: updated.role,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
      updatedEquipmentCount: updated._count.updatedEquipment,
    });
  });

  router.delete('/:id', async (req, res) => {
    const currentAdmin = res.locals.user as AuthenticatedUser | undefined;
    const id = parseInput(userIdSchema, req.params.id);

    if (currentAdmin && currentAdmin.id === id) {
      throw new AppError(
        400,
        'CANNOT_DELETE_SELF',
        'You cannot delete your own administrator account.',
      );
    }

    const existing = await database.user.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User account was not found.');
    }

    await database.user.delete({ where: { id } });
    disconnectUser(id);
    res.status(204).end();
  });

  return router;
}

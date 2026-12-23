import { Router } from 'express';
import type { PrismaClient } from '@prisma/client';
import {
  createAuthenticationMiddleware,
  requireRole,
} from '../auth/auth.middleware.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { AppError } from '../errors/app-error.js';
import { parseInput } from '../errors/parse-input.js';
import {
  createEquipmentSchema,
  equipmentIdSchema,
  equipmentQuerySchema,
  eventQuerySchema,
  updateEquipmentSchema,
  updateEquipmentStatusSchema,
} from './equipment.schemas.js';
import {
  createEquipmentService,
  readEvents,
  type EquipmentPublisher,
} from './equipment.service.js';

function getActor(res: { locals: Record<string, unknown> }) {
  const user = res.locals.user as AuthenticatedUser | undefined;
  if (!user) {
    throw new AppError(
      401,
      'UNAUTHENTICATED',
      'A valid access token is required.',
    );
  }
  return { id: user.id, name: user.name };
}

export function createEquipmentRouter(
  database: PrismaClient,
  publish: EquipmentPublisher,
): Router {
  const router = Router();
  const authenticate = createAuthenticationMiddleware(database);
  const equipmentService = createEquipmentService(database, publish);

  router.use(authenticate);

  router.get('/events', async (req, res) => {
    const query = parseInput(eventQuerySchema, req.query);
    const cursor = BigInt(query.after);
    const events = await readEvents(database, cursor, query.limit + 1);
    const data = events.slice(0, query.limit);
    res.json({
      data,
      nextCursor: data.at(-1)?.id ?? query.after,
      hasMore: events.length > query.limit,
    });
  });

  router.get('/equipment', async (req, res) => {
    const query = parseInput(equipmentQuerySchema, req.query);
    res.json(await equipmentService.list(query));
  });

  router.post('/equipment', async (req, res) => {
    const actor = getActor(res);
    const input = parseInput(createEquipmentSchema, req.body);
    res.status(201).json(await equipmentService.create(input, actor));
  });

  router.get('/equipment/:id', async (req, res) => {
    const id = parseInput(equipmentIdSchema, req.params.id);
    res.json(await equipmentService.get(id));
  });

  router.patch('/equipment/:id', async (req, res) => {
    const actor = getActor(res);
    const id = parseInput(equipmentIdSchema, req.params.id);
    const input = parseInput(updateEquipmentSchema, req.body);
    res.json(await equipmentService.update(id, input, actor));
  });

  router.patch('/equipment/:id/status', async (req, res) => {
    const actor = getActor(res);
    const id = parseInput(equipmentIdSchema, req.params.id);
    const input = parseInput(updateEquipmentStatusSchema, req.body);
    res.json(await equipmentService.setStatus(id, input.status, actor));
  });

  router.delete('/equipment/:id', requireRole('ADMIN'), async (req, res) => {
    const actor = getActor(res);
    const id = parseInput(equipmentIdSchema, req.params.id);
    await equipmentService.delete(id, actor);
    res.status(204).end();
  });

  router.use((_req, _res, next) => {
    next(new AppError(404, 'NOT_FOUND', 'Equipment API route was not found.'));
  });

  return router;
}

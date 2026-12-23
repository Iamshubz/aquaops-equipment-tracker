import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { io as createSocketClient, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { createEquipmentService } from '../src/equipment/equipment.service.js';
import type { EquipmentEventMessage } from '../src/equipment/equipment.types.js';
import {
  createRealtimeServer,
  emitEquipmentEvent,
  sessionRoom,
  userRoom,
} from '../src/realtime/socket.js';
import { testPrisma } from './setup.js';

let realtime: ReturnType<typeof createRealtimeServer>;
let baseUrl: string;
const clients = new Set<Socket>();

const app = createApp(
  testPrisma,
  (event) => emitEquipmentEvent(realtime, event),
  (sessionId) => realtime.in(sessionRoom(sessionId)).disconnectSockets(true),
  (userId) => realtime.in(userRoom(userId)).disconnectSockets(true),
);
const httpServer = createServer(app);

async function createUser(
  name = 'Sarah Klein',
  email = 'sarah.klein@aquaops.test',
  password = 'secure-marine-password',
  role: 'ADMIN' | 'USER' = 'ADMIN',
) {
  return testPrisma.user.create({
    data: {
      name,
      email,
      role,
      passwordHash: await bcrypt.hash(password, env.BCRYPT_ROUNDS),
    },
  });
}

async function login(
  email = 'sarah.klein@aquaops.test',
  password = 'secure-marine-password',
): Promise<{
  token: string;
  user: { id: string; name: string; email: string; role: 'ADMIN' | 'USER' };
}> {
  const response = await request(app).post('/api/auth/login').send({
    email,
    password,
  });
  expect(response.status).toBe(200);
  return {
    token: response.body.token as string,
    user: response.body.user as {
      id: string;
      name: string;
      email: string;
      role: 'ADMIN' | 'USER';
    },
  };
}

async function connectSocket(
  token: string,
  lastEventId = '0',
  beforeConnect?: (socket: Socket) => void,
): Promise<Socket> {
  const client = createSocketClient(baseUrl, {
    transports: ['websocket'],
    reconnection: false,
    auth: { token, lastEventId },
  });
  clients.add(client);
  beforeConnect?.(client);
  await new Promise<void>((resolve, reject) => {
    client.once('connect', resolve);
    client.once('connect_error', reject);
  });
  return client;
}

beforeAll(async () => {
  realtime = createRealtimeServer(httpServer, testPrisma);
  await new Promise<void>((resolve) =>
    httpServer.listen(0, '127.0.0.1', resolve),
  );
  const address = httpServer.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  for (const client of clients) client.disconnect();
  await new Promise<void>((resolve) => realtime.close(() => resolve()));
});

describe('AquaOps authentication, registration, and health API', () => {
  it('reports health status cleanly', async () => {
    const response = await request(app).get('/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', database: 'connected' });
  });

  it('registers new accounts as USER by default and rejects duplicate emails', async () => {
    const registered = await request(app).post('/api/auth/register').send({
      name: 'New Operator',
      email: 'new.operator@aquaops.test',
      password: 'operator-password-123',
    });
    expect(registered.status).toBe(201);
    expect(registered.body.user.role).toBe('USER');
    expect(registered.body.token).toBeTruthy();

    const duplicate = await request(app).post('/api/auth/register').send({
      name: 'Duplicate',
      email: 'new.operator@aquaops.test',
      password: 'another-password-123',
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('authenticates users, rejects bad credentials, rejects expired tokens, and revokes on logout', async () => {
    const user = await createUser();

    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'wrong-password' });
    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword.body.error.code).toBe('INVALID_CREDENTIALS');

    const emptyLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'not-an-email', password: '' });
    expect(emptyLogin.status).toBe(400);

    const expiredToken = jwt.sign({ jti: 'expired-session' }, env.JWT_SECRET, {
      algorithm: 'HS256',
      subject: user.id,
      expiresIn: -10,
    });
    const expiredRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.error.code).toBe('TOKEN_EXPIRED');

    const { token } = await login();
    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(me.status).toBe(200);
    expect(me.body).toEqual({
      id: user.id,
      name: user.name,
      email: user.email,
      role: 'ADMIN',
    });
    expect(me.body).not.toHaveProperty('passwordHash');

    const activeSocket = await connectSocket(token);
    const disconnectPromise = new Promise<void>((resolve) => {
      activeSocket.once('disconnect', () => resolve());
    });

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(logoutRes.status).toBe(204);
    await disconnectPromise;

    const afterLogout = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(afterLogout.status).toBe(401);
  });
});

describe('AquaOps RBAC and admin user management', () => {
  it('blocks normal users from deleting equipment and managing users while allowing admins', async () => {
    const admin = await createUser(
      'Sarah Klein',
      'sarah.klein@aquaops.test',
      'secure-marine-password',
      'ADMIN',
    );
    const operator = await createUser(
      'Marcus Chen',
      'marcus.chen@aquaops.test',
      'secure-marine-password',
      'USER',
    );
    const adminSession = await login(admin.email);
    const userSession = await login(operator.email);
    const adminAuth = { Authorization: `Bearer ${adminSession.token}` };
    const userAuth = { Authorization: `Bearer ${userSession.token}` };

    const created = await request(app)
      .post('/api/equipment')
      .set(userAuth)
      .send({ name: 'Depth Sensor', type: 'Sensor', status: 'AVAILABLE' });
    expect(created.status).toBe(201);
    const equipmentId = created.body.id as string;

    // Normal user cannot delete equipment or access /api/users
    expect(
      (await request(app).delete(`/api/equipment/${equipmentId}`).set(userAuth))
        .status,
    ).toBe(403);
    expect((await request(app).get('/api/users').set(userAuth)).status).toBe(
      403,
    );
    expect(
      (
        await request(app)
          .patch(`/api/users/${operator.id}/role`)
          .set(userAuth)
          .send({ role: 'ADMIN' })
      ).status,
    ).toBe(403);
    expect(
      (await request(app).delete(`/api/users/${admin.id}`).set(userAuth))
        .status,
    ).toBe(403);

    // Admin can list users, cannot self-demote or self-delete
    const usersList = await request(app).get('/api/users').set(adminAuth);
    expect(usersList.status).toBe(200);
    expect(usersList.body.data).toHaveLength(2);
    expect(
      (
        await request(app)
          .patch(`/api/users/${admin.id}/role`)
          .set(adminAuth)
          .send({ role: 'USER' })
      ).status,
    ).toBe(400);
    expect(
      (await request(app).delete(`/api/users/${admin.id}`).set(adminAuth))
        .status,
    ).toBe(400);

    // Admin promotes user, then deletes user (disconnecting live sockets)
    const promoted = await request(app)
      .patch(`/api/users/${operator.id}/role`)
      .set(adminAuth)
      .send({ role: 'ADMIN' });
    expect(promoted.status).toBe(200);
    expect(promoted.body.role).toBe('ADMIN');

    const userSocket = await connectSocket(userSession.token);
    const disconnectPromise = new Promise<void>((resolve) => {
      userSocket.once('disconnect', () => resolve());
    });
    expect(
      (await request(app).delete(`/api/users/${operator.id}`).set(adminAuth))
        .status,
    ).toBe(204);
    await disconnectPromise;

    // Admin deletes equipment successfully
    expect(
      (
        await request(app)
          .delete(`/api/equipment/${equipmentId}`)
          .set(adminAuth)
      ).status,
    ).toBe(204);
  });
});

describe('AquaOps equipment CRUD, validation, and concurrency', () => {
  it('protects, validates, creates, filters, updates, and deletes equipment', async () => {
    await createUser();
    expect((await request(app).get('/api/equipment')).status).toBe(401);

    const { token, user } = await login();
    const auth = { Authorization: `Bearer ${token}` };

    expect(
      (
        await request(app)
          .post('/api/equipment')
          .set(auth)
          .send({ name: '   ', type: 'Sonar' })
      ).status,
    ).toBe(400);
    expect(
      (
        await request(app)
          .post('/api/equipment')
          .set(auth)
          .set('Content-Type', 'application/json')
          .send('{"name":')
      ).status,
    ).toBe(400);
    expect(
      (
        await request(app)
          .post('/api/equipment')
          .set(auth)
          .send({ name: 'Missing type' })
      ).status,
    ).toBe(400);
    expect(
      (
        await request(app)
          .post('/api/equipment')
          .set(auth)
          .send({ name: 'Bad Status Unit', type: 'Sensor', status: 'LOST' })
      ).status,
    ).toBe(400);
    expect(
      (await request(app).get('/api/equipment/not-a-uuid').set(auth)).status,
    ).toBe(400);

    const created = await request(app)
      .post('/api/equipment')
      .set(auth)
      .send({ name: 'Inspection ROV', type: 'Underwater Vehicle' });
    expect(created.status).toBe(201);
    expect(created.body.equipmentCode).toMatch(/^ROV-\d{3}$/);
    expect(created.body.status).toBe('AVAILABLE');
    expect(created.body.updatedBy).toEqual({ id: user.id, name: user.name });
    const id = created.body.id as string;

    await request(app).post('/api/equipment').set(auth).send({
      name: 'Imaging Sonar',
      type: 'Sonar',
      status: 'MAINTENANCE',
    });

    const filtered = await request(app)
      .get('/api/equipment?q=ROV&status=AVAILABLE')
      .set(auth);
    expect(filtered.status).toBe(200);
    expect(filtered.body.total).toBe(1);
    expect(filtered.body.summary).toEqual({
      total: 2,
      available: 1,
      inUse: 0,
      maintenance: 1,
    });
    expect(filtered.body.types).toEqual(['Sonar', 'Underwater Vehicle']);

    expect(
      (await request(app).patch(`/api/equipment/${id}`).set(auth).send({}))
        .status,
    ).toBe(400);
    expect(
      (
        await request(app)
          .patch(`/api/equipment/${id}/status`)
          .set(auth)
          .send({ status: 'BROKEN' })
      ).status,
    ).toBe(400);

    const statusUpdated = await request(app)
      .patch(`/api/equipment/${id}/status`)
      .set(auth)
      .send({ status: 'IN_USE' });
    expect(statusUpdated.status).toBe(200);
    expect(statusUpdated.body.status).toBe('IN_USE');

    const conflictRes = await request(app)
      .patch(`/api/equipment/${id}`)
      .set(auth)
      .send({
        name: 'Stale Edit ROV',
        expectedUpdatedAt: created.body.updatedAt,
      });
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.error.code).toBe('EQUIPMENT_CONFLICT');

    const edited = await request(app)
      .patch(`/api/equipment/${id}`)
      .set(auth)
      .send({
        name: 'Work-Class ROV',
        type: 'Underwater Vehicle',
        status: 'IN_USE',
        expectedUpdatedAt: statusUpdated.body.updatedAt,
      });
    expect(edited.status).toBe(200);
    expect(edited.body.name).toBe('Work-Class ROV');

    expect(
      (await request(app).delete(`/api/equipment/${id}`).set(auth)).status,
    ).toBe(204);
    expect(
      (await request(app).get(`/api/equipment/${id}`).set(auth)).status,
    ).toBe(404);
  });

  it('persists equipment records in PostgreSQL', async () => {
    await createUser();
    const { token } = await login();
    const response = await request(app)
      .post('/api/equipment')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Multibeam Echo Sounder',
        type: 'Sonar',
        status: 'AVAILABLE',
      });
    expect(response.status).toBe(201);
    const persisted = await testPrisma.equipment.findUnique({
      where: { id: response.body.id as string },
    });
    expect(persisted?.name).toBe('Multibeam Echo Sounder');
    expect(persisted?.equipmentCode).toMatch(/^SNR-\d{3}$/);
  });
});

describe('AquaOps real-time Socket.IO synchronization', () => {
  it('rejects unauthenticated sockets', async () => {
    const unauthorizedClient = createSocketClient(baseUrl, {
      transports: ['websocket'],
      reconnection: false,
      auth: { token: 'invalid-token' },
    });
    clients.add(unauthorizedClient);
    const error = await new Promise<Error>((resolve) => {
      unauthorizedClient.once('connect_error', resolve);
    });
    expect(error.message).toBe('unauthorized');
  });

  it('broadcasts created, statusChanged, updated, and deleted events and replays missed events on reconnect', async () => {
    await createUser(
      'Sarah Klein',
      'sarah.klein@aquaops.test',
      'secure-marine-password',
      'ADMIN',
    );
    await createUser(
      'Marcus Chen',
      'marcus.chen@aquaops.test',
      'secure-marine-password',
      'USER',
    );
    const sessionA = await login('sarah.klein@aquaops.test');
    const sessionB = await login('marcus.chen@aquaops.test');

    const socketA = await connectSocket(sessionA.token);
    const socketB = await connectSocket(sessionB.token);

    const createdA = new Promise<EquipmentEventMessage>((resolve) => {
      socketA.once('equipment:created', resolve);
    });
    const createdB = new Promise<EquipmentEventMessage>((resolve) => {
      socketB.once('equipment:created', resolve);
    });

    const createRes = await request(app)
      .post('/api/equipment')
      .set('Authorization', `Bearer ${sessionA.token}`)
      .send({ name: 'Depth Sensor', type: 'Sensor', status: 'AVAILABLE' });
    expect(createRes.status).toBe(201);
    const equipmentId = createRes.body.id as string;

    const eventA = await createdA;
    const eventB = await createdB;
    expect(eventA.id).toBe(eventB.id);
    expect(eventA.type).toBe('equipment:created');
    expect(eventA.payload.equipment?.equipmentCode).toBe(
      createRes.body.equipmentCode,
    );

    socketB.disconnect();

    const statusPromiseA = new Promise<EquipmentEventMessage>((resolve) => {
      socketA.once('equipment:statusChanged', resolve);
    });
    await request(app)
      .patch(`/api/equipment/${equipmentId}/status`)
      .set('Authorization', `Bearer ${sessionA.token}`)
      .send({ status: 'IN_USE' });
    const statusEvent = await statusPromiseA;
    expect(statusEvent.payload.equipment?.status).toBe('IN_USE');

    const deletedPromiseA = new Promise<EquipmentEventMessage>((resolve) => {
      socketA.once('equipment:deleted', resolve);
    });
    await request(app)
      .delete(`/api/equipment/${equipmentId}`)
      .set('Authorization', `Bearer ${sessionA.token}`);
    const deletedEvent = await deletedPromiseA;
    expect(deletedEvent.equipmentId).toBe(equipmentId);

    const replayedEvents: EquipmentEventMessage[] = [];
    let syncComplete!: Promise<{ cursor: string; hasMore: boolean }>;
    await connectSocket(sessionB.token, eventB.id, (reconnected) => {
      reconnected.on('equipment:statusChanged', (e) => replayedEvents.push(e));
      reconnected.on('equipment:deleted', (e) => replayedEvents.push(e));
      syncComplete = new Promise((resolve) => {
        reconnected.once(
          'equipment:sync_complete',
          (cursor: string, hasMore: boolean) => resolve({ cursor, hasMore }),
        );
      });
    });

    const syncResult = await syncComplete;
    expect(syncResult.hasMore).toBe(false);
    expect(syncResult.cursor).toBe(deletedEvent.id);
    expect(replayedEvents.map((e) => e.id)).toEqual([
      statusEvent.id,
      deletedEvent.id,
    ]);
  });

  it('does not publish an event when the database transaction fails', async () => {
    const failingDatabase = {
      $transaction: vi.fn(async () => {
        throw new Error('database unavailable');
      }),
    } as unknown as PrismaClient;
    const publish = vi.fn();
    const service = createEquipmentService(failingDatabase, publish);

    await expect(
      service.create(
        {
          name: 'Failure case sensor',
          type: 'Sensor',
          status: 'AVAILABLE',
        },
        { id: '00000000-0000-4000-8000-000000000001', name: 'Test User' },
      ),
    ).rejects.toThrow('database unavailable');
    expect(publish).not.toHaveBeenCalled();
  });
});

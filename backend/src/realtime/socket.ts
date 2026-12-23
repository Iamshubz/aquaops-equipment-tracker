import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import type { PrismaClient } from '@prisma/client';
import { resolveToken } from '../auth/auth.service.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { env } from '../config/env.js';
import { readEvents } from '../equipment/equipment.service.js';
import type {
  EquipmentEventMessage,
  EquipmentEventType,
} from '../equipment/equipment.types.js';

type ClientToServerEvents = Record<never, never>;

interface ServerToClientEvents {
  'equipment:created': (event: EquipmentEventMessage) => void;
  'equipment:updated': (event: EquipmentEventMessage) => void;
  'equipment:statusChanged': (event: EquipmentEventMessage) => void;
  'equipment:deleted': (event: EquipmentEventMessage) => void;
  'equipment:sync_complete': (cursor: string, hasMore: boolean) => void;
  'equipment:sync_error': () => void;
}

interface SocketData {
  user: AuthenticatedUser;
  lastEventId: string;
}

export function sessionRoom(sessionId: string): string {
  return `session:${sessionId}`;
}

export function userRoom(userId: string): string {
  return `user:${userId}`;
}

export function emitEquipmentEvent(
  io: Server<
    ClientToServerEvents,
    ServerToClientEvents,
    Record<string, never>,
    SocketData
  >,
  event: EquipmentEventMessage,
): void {
  const eventName: EquipmentEventType = event.type;
  io.emit(eventName, event);
}

export function createRealtimeServer(
  httpServer: HttpServer,
  database: PrismaClient,
) {
  const allowedOrigins = env.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const io = new Server<
    ClientToServerEvents,
    ServerToClientEvents,
    Record<string, never>,
    SocketData
  >(httpServer, {
    transports: ['websocket', 'polling'],
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
    connectionStateRecovery: {
      maxDisconnectionDuration: 120_000,
      skipMiddlewares: false,
    },
  });

  io.use(async (socket, next) => {
    const { token, lastEventId } = socket.handshake.auth as {
      token?: unknown;
      lastEventId?: unknown;
    };
    if (typeof token !== 'string' || token.trim().length === 0) {
      next(new Error('unauthorized'));
      return;
    }

    const cursor = typeof lastEventId === 'string' ? lastEventId : '0';
    if (!/^\d+$/.test(cursor)) {
      next(new Error('invalid_cursor'));
      return;
    }

    try {
      socket.data.user = await resolveToken(database, token);
      socket.data.lastEventId = cursor;
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', async (socket) => {
    await socket.join([
      sessionRoom(socket.data.user.sessionId),
      userRoom(socket.data.user.id),
    ]);
    let expiryTimer: NodeJS.Timeout;
    const disconnectAtExpiry = (): void => {
      const remaining =
        socket.data.user.sessionExpiresAt.getTime() - Date.now();
      if (remaining <= 0) {
        socket.disconnect(true);
        return;
      }
      expiryTimer = setTimeout(
        disconnectAtExpiry,
        Math.min(remaining, 2_147_000_000),
      );
      expiryTimer.unref();
    };
    disconnectAtExpiry();
    socket.once('disconnect', () => clearTimeout(expiryTimer));

    try {
      const missedEvents = await readEvents(
        database,
        BigInt(socket.data.lastEventId),
        501,
      );
      for (const event of missedEvents.slice(0, 500)) {
        socket.emit(event.type, event);
      }
      const cursor =
        missedEvents.at(Math.min(missedEvents.length, 500) - 1)?.id ??
        socket.data.lastEventId;
      socket.emit('equipment:sync_complete', cursor, missedEvents.length > 500);
    } catch (error) {
      console.error('Socket equipment replay failed.', error);
      socket.emit('equipment:sync_error');
    }
  });

  return io;
}

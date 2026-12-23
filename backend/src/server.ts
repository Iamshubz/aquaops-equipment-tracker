import { createServer } from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { prisma } from './db/prisma.js';
import {
  createRealtimeServer,
  emitEquipmentEvent,
  sessionRoom,
  userRoom,
} from './realtime/socket.js';

const realtimeRef: {
  current: ReturnType<typeof createRealtimeServer> | undefined;
} = {
  current: undefined,
};
const app = createApp(
  prisma,
  (event) => {
    if (realtimeRef.current) {
      emitEquipmentEvent(realtimeRef.current, event);
    }
  },
  (sessionId) => {
    realtimeRef.current?.in(sessionRoom(sessionId)).disconnectSockets(true);
  },
  (userId) => {
    realtimeRef.current?.in(userRoom(userId)).disconnectSockets(true);
  },
);
const httpServer = createServer(app);
const realtime = createRealtimeServer(httpServer, prisma);
realtimeRef.current = realtime;

httpServer.listen(env.PORT, () => {
  console.info(`AquaOps API listening on port ${env.PORT}.`);
});

async function shutdown(signal: string): Promise<void> {
  console.info(`Received ${signal}; shutting down.`);
  realtime.close();
  httpServer.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

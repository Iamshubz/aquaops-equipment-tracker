import { io, type Socket } from 'socket.io-client';
import type { EquipmentEventMessage } from '../types/equipment';

export interface ServerToClientEvents {
  'equipment:created': (event: EquipmentEventMessage) => void;
  'equipment:updated': (event: EquipmentEventMessage) => void;
  'equipment:statusChanged': (event: EquipmentEventMessage) => void;
  'equipment:deleted': (event: EquipmentEventMessage) => void;
  'equipment:sync_complete': (cursor: string, hasMore: boolean) => void;
  'equipment:sync_error': () => void;
}

export type AquaOpsSocket = Socket<ServerToClientEvents, Record<never, never>>;

export function createEquipmentSocket(
  token: string,
  getLastEventId: () => string,
): AquaOpsSocket {
  const rawSocketUrl = (
    import.meta.env.VITE_SOCKET_URL as string | undefined
  )?.trim();

  return io(rawSocketUrl || undefined, {
    transports: ['websocket', 'polling'],
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 8000,
    auth: (callback) => {
      callback({
        token,
        lastEventId: getLastEventId(),
      });
    },
  });
}

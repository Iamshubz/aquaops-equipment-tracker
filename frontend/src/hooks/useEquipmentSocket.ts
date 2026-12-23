import { useEffect, useRef, useState } from 'react';
import { createEquipmentSocket } from '../services/socket';
import type {
  ConnectionState,
  EquipmentEventMessage,
} from '../types/equipment';

interface UseEquipmentSocketOptions {
  token: string | null;
  lastEventIdRef: React.MutableRefObject<string>;
  onEvent: (event: EquipmentEventMessage) => void;
  onSyncComplete: (cursor: string, hasMore: boolean) => void;
  onSyncError: () => void;
  onAuthError: () => void;
}

export function useEquipmentSocket({
  token,
  lastEventIdRef,
  onEvent,
  onSyncComplete,
  onSyncError,
  onAuthError,
}: UseEquipmentSocketOptions): ConnectionState {
  const [connectionState, setConnectionState] =
    useState<ConnectionState>('reconnecting');
  const handlersRef = useRef({
    onEvent,
    onSyncComplete,
    onSyncError,
    onAuthError,
  });

  useEffect(() => {
    handlersRef.current = {
      onEvent,
      onSyncComplete,
      onSyncError,
      onAuthError,
    };
  }, [onEvent, onSyncComplete, onSyncError, onAuthError]);

  useEffect(() => {
    if (!token) {
      setConnectionState('offline');
      return;
    }

    const socket = createEquipmentSocket(token, () => lastEventIdRef.current);
    let disposed = false;

    const handleConnect = () => {
      if (!disposed) setConnectionState('live');
    };

    const handleDisconnect = (reason: string) => {
      if (disposed) return;
      if (reason === 'io server disconnect') {
        setConnectionState('offline');
      } else {
        setConnectionState(navigator.onLine ? 'reconnecting' : 'offline');
      }
    };

    const handleConnectError = (error: Error) => {
      if (disposed) return;
      if (error.message === 'unauthorized') {
        setConnectionState('offline');
        socket.disconnect();
        handlersRef.current.onAuthError();
        return;
      }
      setConnectionState(navigator.onLine ? 'reconnecting' : 'offline');
    };

    const handleReconnectAttempt = () => {
      if (!disposed) {
        setConnectionState(navigator.onLine ? 'reconnecting' : 'offline');
      }
    };

    const handleEquipmentEvent = (event: EquipmentEventMessage) => {
      if (!disposed) handlersRef.current.onEvent(event);
    };

    const handleSyncComplete = (cursor: string, hasMore: boolean) => {
      if (!disposed) handlersRef.current.onSyncComplete(cursor, hasMore);
    };

    const handleSyncError = () => {
      if (!disposed) handlersRef.current.onSyncError();
    };

    const handleBrowserOffline = () => {
      if (!disposed) setConnectionState('offline');
    };

    const handleBrowserOnline = () => {
      if (!disposed) {
        setConnectionState('reconnecting');
        if (!socket.connected) {
          socket.connect();
        }
      }
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.io.on('reconnect_attempt', handleReconnectAttempt);
    socket.on('equipment:created', handleEquipmentEvent);
    socket.on('equipment:updated', handleEquipmentEvent);
    socket.on('equipment:statusChanged', handleEquipmentEvent);
    socket.on('equipment:deleted', handleEquipmentEvent);
    socket.on('equipment:sync_complete', handleSyncComplete);
    socket.on('equipment:sync_error', handleSyncError);

    window.addEventListener('offline', handleBrowserOffline);
    window.addEventListener('online', handleBrowserOnline);

    setConnectionState(navigator.onLine ? 'reconnecting' : 'offline');
    socket.connect();

    return () => {
      disposed = true;
      window.removeEventListener('offline', handleBrowserOffline);
      window.removeEventListener('online', handleBrowserOnline);
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      socket.io.off('reconnect_attempt', handleReconnectAttempt);
      socket.off('equipment:created', handleEquipmentEvent);
      socket.off('equipment:updated', handleEquipmentEvent);
      socket.off('equipment:statusChanged', handleEquipmentEvent);
      socket.off('equipment:deleted', handleEquipmentEvent);
      socket.off('equipment:sync_complete', handleSyncComplete);
      socket.off('equipment:sync_error', handleSyncError);
      socket.disconnect();
    };
  }, [token, lastEventIdRef]);

  return connectionState;
}

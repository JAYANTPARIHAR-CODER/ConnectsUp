import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { user, token, incrementNotifications, incrementMessages } = useAuth();
  const { showToast } = useToast();
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef(null);

  // Subscribed listeners
  const notificationListeners = useRef(new Set());
  const messageListeners = useRef(new Set());

  const onNotification = useCallback((callback) => {
    notificationListeners.current.add(callback);
    return () => notificationListeners.current.delete(callback);
  }, []);

  const onMessage = useCallback((callback) => {
    messageListeners.current.add(callback);
    return () => messageListeners.current.delete(callback);
  }, []);

  useEffect(() => {
    if (!token || !user) {
      if (socketRef.current) {
        socketRef.current.close();
        socketRef.current = null;
      }
      setIsConnected(false);
      return;
    }

    let isCleanedUp = false;
    let reconnectTimeout = null;

    const connect = () => {
      if (isCleanedUp) return;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const host = window.location.host;
      const wsUrl = `${protocol}//${host}/ws?token=${encodeURIComponent(token)}`;

      const ws = new WebSocket(wsUrl);
      socketRef.current = ws;

      ws.onopen = () => {
        if (isCleanedUp) return;
        setIsConnected(true);
        console.log('[WebSocket] Connected to real-time server');
      };

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);

          if (payload.type === 'notification' && payload.data) {
            incrementNotifications();
            const senderName = payload.data.sender ? payload.data.sender.username : 'Someone';
            showToast(`🔔 @${senderName} ${payload.data.text}`, 'info');

            // Dispatch to listeners
            notificationListeners.current.forEach((cb) => cb(payload.data));
          }

          if (payload.type === 'message' && payload.data) {
            incrementMessages();
            // Dispatch to message listeners
            messageListeners.current.forEach((cb) => cb(payload.data));
          }

          if (payload.type === 'message_sent' && payload.data) {
            // Sync own sent message across other open tabs/devices without incrementing unread
            messageListeners.current.forEach((cb) => cb(payload.data));
          }
        } catch (err) {
          console.error('[WebSocket] Message parse error:', err);
        }
      };

      ws.onclose = () => {
        if (isCleanedUp) return;
        setIsConnected(false);
        console.log('[WebSocket] Connection closed. Reconnecting in 3s...');
        reconnectTimeout = setTimeout(connect, 3000);
      };

      ws.onerror = (err) => {
        console.warn('[WebSocket] Error observed:', err);
      };
    };

    connect();

    return () => {
      isCleanedUp = true;
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      if (socketRef.current) {
        socketRef.current.close();
        socketRef.current = null;
      }
      setIsConnected(false);
    };
  }, [token, user, incrementNotifications, incrementMessages, showToast]);

  return (
    <SocketContext.Provider
      value={{
        isConnected,
        onNotification,
        onMessage,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
}

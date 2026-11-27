const { WebSocketServer, WebSocket } = require('ws');
const dataStore = require('../dataStore');

/**
 * WebSocket Server for Real-Time Notifications and Messaging.
 * Attached directly to plain Node.js http.Server via the 'upgrade' event.
 */

function setupWebSocket(httpServer) {
  const wss = new WebSocketServer({ noServer: true });

  // Map: userId -> Set of WebSocket instances (allows multiple tabs/devices)
  const userSockets = new Map();

  httpServer.on('upgrade', (req, socket, head) => {
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost:3000'}`);
    
    if (parsedUrl.pathname === '/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req, parsedUrl);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on('connection', (ws, req, parsedUrl) => {
    let authenticatedUserId = null;

    // Try authenticating via URL query parameter: /ws?token=...
    const queryToken = parsedUrl ? parsedUrl.searchParams.get('token') : null;
    if (queryToken) {
      const session = dataStore.getSession(queryToken);
      if (session) {
        authenticatedUserId = session.userId;
        registerUserSocket(authenticatedUserId, ws);
        ws.send(JSON.stringify({ type: 'authenticated', userId: authenticatedUserId }));
      }
    }

    ws.isAlive = true;
    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', (raw) => {
      try {
        const payload = JSON.parse(raw.toString('utf8'));
        
        // Handle auth message
        if (payload.type === 'auth' && payload.token) {
          const session = dataStore.getSession(payload.token);
          if (session) {
            authenticatedUserId = session.userId;
            registerUserSocket(authenticatedUserId, ws);
            ws.send(JSON.stringify({ type: 'authenticated', userId: authenticatedUserId }));
          } else {
            ws.send(JSON.stringify({ type: 'error', message: 'Invalid authentication token' }));
          }
        }

        // Handle ping
        if (payload.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong' }));
        }
      } catch (err) {
        console.error('[WS Message Error]:', err.message);
      }
    });

    ws.on('close', () => {
      if (authenticatedUserId) {
        unregisterUserSocket(authenticatedUserId, ws);
      }
    });

    ws.on('error', (err) => {
      console.error('[WS Socket Error]:', err.message);
    });
  });

  function registerUserSocket(userId, ws) {
    if (!userSockets.has(userId)) {
      userSockets.set(userId, new Set());
    }
    userSockets.get(userId).add(ws);
  }

  function unregisterUserSocket(userId, ws) {
    if (userSockets.has(userId)) {
      const set = userSockets.get(userId);
      set.delete(ws);
      if (set.size === 0) {
        userSockets.delete(userId);
      }
    }
  }

  function sendToUser(userId, data) {
    const sockets = userSockets.get(userId);
    if (!sockets) return false;

    const payload = JSON.stringify(data);
    for (const ws of sockets) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(payload);
      }
    }
    return true;
  }

  // Hook into DataStore callbacks for real-time dispatch
  dataStore.onNotificationCreated = (notification) => {
    const sender = dataStore.getUserById(notification.senderId);
    const enriched = {
      ...notification,
      sender: dataStore.toSafeUser(sender, notification.recipientId),
    };
    sendToUser(notification.recipientId, {
      type: 'notification',
      data: enriched,
    });
  };

  dataStore.onMessageCreated = (message) => {
    // Send to receiver
    sendToUser(message.receiverId, {
      type: 'message',
      data: message,
    });
    // Also broadcast to other sender tabs
    sendToUser(message.senderId, {
      type: 'message_sent',
      data: message,
    });
  };

  // Keep-alive heartbeat interval every 30s
  const interval = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.isAlive === false) {
        return ws.terminate();
      }
      ws.isAlive = false;
      ws.ping();
    }
  }, 30000);

  wss.on('close', () => {
    clearInterval(interval);
  });

  console.log('[WebSocket] Real-time WebSocket server initialized on /ws');
  return { wss, sendToUser };
}

module.exports = { setupWebSocket };

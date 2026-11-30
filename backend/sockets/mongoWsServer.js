const { WebSocketServer, WebSocket } = require("ws");
const jwt = require("jsonwebtoken");

/**
 * WebSocket Server for Real-Time Messaging across sessions/devices.
 * Authenticates connections using the same JWT as HTTP routes.
 */
function setupMongoWebSocket(httpServer) {
  const wss = new WebSocketServer({ noServer: true });
  // Map: userId (string) -> Set<WebSocket>
  const userSockets = new Map();

  function registerUserSocket(userId, ws) {
    const key = String(userId);
    if (!userSockets.has(key)) {
      userSockets.set(key, new Set());
    }
    userSockets.get(key).add(ws);
  }

  function unregisterUserSocket(userId, ws) {
    const key = String(userId);
    const set = userSockets.get(key);
    if (!set) return;
    set.delete(ws);
    if (set.size === 0) {
      userSockets.delete(key);
    }
  }

  function verifyJwt(token) {
    try {
      if (!token) return null;
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      return decoded?.userId ? String(decoded.userId) : null;
    } catch {
      return null;
    }
  }

  httpServer.on("upgrade", (req, socket, head) => {
    const parsedUrl = new URL(
      req.url,
      `http://${req.headers.host || "localhost:3000"}`,
    );

    if (parsedUrl.pathname === "/ws") {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req, parsedUrl);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on("connection", (ws, req, parsedUrl) => {
    let authenticatedUserId = null;

    const queryToken = parsedUrl ? parsedUrl.searchParams.get("token") : null;
    const userIdFromQuery = verifyJwt(queryToken);
    if (userIdFromQuery) {
      authenticatedUserId = userIdFromQuery;
      registerUserSocket(authenticatedUserId, ws);
      ws.send(JSON.stringify({ type: "authenticated", userId: authenticatedUserId }));
    }

    ws.isAlive = true;
    ws.on("pong", () => {
      ws.isAlive = true;
    });

    ws.on("message", (raw) => {
      try {
        const payload = JSON.parse(raw.toString("utf8"));

        if (payload.type === "auth" && payload.token) {
          const userId = verifyJwt(payload.token);
          if (userId) {
            authenticatedUserId = userId;
            registerUserSocket(authenticatedUserId, ws);
            ws.send(JSON.stringify({ type: "authenticated", userId: authenticatedUserId }));
          } else {
            ws.send(JSON.stringify({ type: "error", message: "Invalid authentication token" }));
          }
        }

        if (payload.type === "ping") {
          ws.send(JSON.stringify({ type: "pong" }));
        }
      } catch (err) {
        console.error("[WS Message Error]:", err.message);
      }
    });

    ws.on("close", () => {
      if (authenticatedUserId) {
        unregisterUserSocket(authenticatedUserId, ws);
      }
    });

    ws.on("error", (err) => {
      console.error("[WS Socket Error]:", err.message);
    });
  });

  function sendToUser(userId, data) {
    const sockets = userSockets.get(String(userId));
    if (!sockets || sockets.size === 0) return false;

    const payload = JSON.stringify(data);
    for (const ws of sockets) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(payload);
      }
    }
    return true;
  }

  const interval = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.isAlive === false) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      ws.ping();
    }
  }, 30000);

  wss.on("close", () => {
    clearInterval(interval);
  });

  console.log("[WebSocket] Real-time WebSocket server initialized on /ws");
  return { wss, sendToUser };
}

module.exports = { setupMongoWebSocket };

const dataStore = require("../dataStore");
const {
  generateSalt,
  hashPassword,
  verifyPassword,
  generateToken,
  generateId,
} = require("../utils/crypto");
const { parseJsonBody, sendJson, sendError } = require("../utils/bodyParser");
const { requireAuth } = require("../middleware/auth");

function registerAuthRoutes(router) {
  // POST /api/auth/signup
  router.post("/api/auth/signup", async (req, res) => {
    const body = await parseJsonBody(req);
    const { username, email, password, name, bio, isPrivate } = body;

    // Validation
    if (!username || !username.trim()) {
      return sendError(res, 400, "Username is required");
    }
    if (!email || !email.includes("@")) {
      return sendError(res, 400, "A valid email is required");
    }
    if (!password || password.length < 6) {
      return sendError(res, 400, "Password must be at least 6 characters long");
    }

    const cleanUsername = username.trim().toLowerCase();
    const cleanEmail = email.trim().toLowerCase();

    // Check duplicate
    if (dataStore.getUserByUsername(cleanUsername)) {
      return sendError(res, 409, "Username is already taken");
    }
    if (dataStore.getUserByEmail(cleanEmail)) {
      return sendError(res, 409, "Email is already registered");
    }

    const salt = generateSalt();
    const passwordHash = hashPassword(password, salt);

    const newUser = {
      id: generateId(),
      username: cleanUsername,
      email: cleanEmail,
      name: (name && name.trim()) || username.trim(),
      bio: bio ? bio.trim() : "",
      avatar:
        "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=400&q=80",
      isPrivate: Boolean(isPrivate),
      passwordHash,
      salt,
      createdAt: new Date().toISOString(),
    };

    dataStore.addUser(newUser);

    // Create session token
    const token = generateToken();
    dataStore.createSession(token, newUser.id);

    return sendJson(res, 201, {
      success: true,
      message: "Registration successful",
      token,
      user: dataStore.toSafeUser(newUser, newUser.id),
    });
  });

  // POST /api/auth/login
  router.post("/api/auth/login", async (req, res) => {
    const body = await parseJsonBody(req);
    const { identifier, username, email, password } = body;
    const loginTarget = (identifier || username || email || "")
      .trim()
      .toLowerCase();

    if (!loginTarget || !password) {
      return sendError(
        res,
        400,
        "Please provide your username/email and password",
      );
    }

    // Find user by username or email
    const user =
      dataStore.getUserByUsername(loginTarget) ||
      dataStore.getUserByEmail(loginTarget);
    if (!user) {
      return sendError(res, 401, "Invalid credentials");
    }

    const isValid = verifyPassword(password, user.passwordHash, user.salt);
    if (!isValid) {
      return sendError(res, 401, "Invalid credentials");
    }

    const token = generateToken(newUser.id);
    dataStore.createSession(token, user.id);

    return sendJson(res, 200, {
      success: true,
      message: "Login successful",
      token,
      user: dataStore.toSafeUser(user, user.id),
    });
  });

  // POST /api/auth/logout
  router.post("/api/auth/logout", async (req, res) => {
    if (!requireAuth(req, res)) return;

    if (req.token) {
      dataStore.deleteSession(req.token);
    }

    return sendJson(res, 200, {
      success: true,
      message: "Logged out successfully",
    });
  });

  // GET /api/auth/me
  router.get("/api/auth/me", async (req, res) => {
    if (!requireAuth(req, res)) return;

    const safeUser = dataStore.toSafeUser(req.user, req.user.id);
    const notifications = dataStore.getNotifications(req.user.id);
    const unreadNotifications = notifications.filter((n) => !n.isRead).length;

    const conversations = dataStore.getConversations(req.user.id);
    const unreadMessages = conversations.reduce(
      (acc, c) => acc + c.unreadCount,
      0,
    );

    return sendJson(res, 200, {
      success: true,
      user: safeUser,
      counts: {
        unreadNotifications,
        unreadMessages,
      },
    });
  });
}

module.exports = { registerAuthRoutes };

const jwt = require("jsonwebtoken");
const User = require("../models/User");

function extractToken(req) {
  const authHeader = req.headers.authorization || "";

  if (!authHeader.startsWith("Bearer ")) {
    return null;
  }

  return authHeader.slice(7).trim() || null;
}

async function authenticate(req) {
  try {
    const token = extractToken(req);

    if (!token) {
      req.user = null;
      return false;
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.userId);

    if (!user) {
      req.user = null;
      return false;
    }

    req.user = user;
    req.token = token;

    return true;
  } catch (error) {
    req.user = null;
    return false;
  }
}

async function requireAuth(req, res) {
  const authenticated = await authenticate(req);

  if (!authenticated) {
    res.writeHead(401, {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    });

    res.end(JSON.stringify({
      success: false,
      error: "Authentication required or token expired",
    }));

    return false;
  }

  return true;
}

async function optionalAuth(req) {
  await authenticate(req);
  return true;
}

module.exports = {
  extractToken,
  authenticate,
  requireAuth,
  optionalAuth,
};

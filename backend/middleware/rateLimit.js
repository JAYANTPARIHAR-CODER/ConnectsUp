/**
 * In-memory Rate Limiter
 * Tracks request count per IP in sliding windows.
 */

const ipRequests = new Map();

// Periodic cleanup every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [ip, data] of ipRequests.entries()) {
    if (now - data.startTime > 60000) {
      ipRequests.delete(ip);
    }
  }
}, 5 * 60 * 1000);

function rateLimit(options = {}) {
  const windowMs = options.windowMs || 60 * 1000; // 1 minute
  const max = options.max || 120; // 120 requests per minute

  return function (req, res) {
    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
    const now = Date.now();

    let record = ipRequests.get(ip);
    if (!record || (now - record.startTime) > windowMs) {
      record = { count: 1, startTime: now };
      ipRequests.set(ip, record);
      return true; // allowed
    }

    record.count++;
    if (record.count > max) {
      res.writeHead(429, {
        'Content-Type': 'application/json',
        'Retry-After': Math.ceil((windowMs - (now - record.startTime)) / 1000),
      });
      res.end(JSON.stringify({
        success: false,
        error: 'Too many requests, please try again later.',
      }));
      return false; // blocked
    }

    return true;
  };
}

module.exports = { rateLimit };

/**
 * Safe JSON request body parser with payload size limit.
 * Reads the request stream chunks and parses to JSON.
 */

const MAX_JSON_SIZE = 15 * 1024 * 1024; // 15MB limit (supports small base64 uploads)

function parseJsonBody(req, limit = MAX_JSON_SIZE) {
  return new Promise((resolve, reject) => {
    // If body has already been parsed
    if (req.body !== undefined) {
      return resolve(req.body);
    }

    const contentType = req.headers['content-type'] || '';
    if (!contentType.includes('application/json')) {
      req.body = {};
      return resolve(req.body);
    }

    let totalSize = 0;
    const chunks = [];

    req.on('data', (chunk) => {
      totalSize += chunk.length;
      if (totalSize > limit) {
        req.destroy();
        const err = new Error('Payload Too Large: Maximum allowed size is ' + Math.round(limit / (1024 * 1024)) + 'MB');
        err.statusCode = 413;
        return reject(err);
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (chunks.length === 0) {
        req.body = {};
        return resolve(req.body);
      }

      try {
        const rawString = Buffer.concat(chunks).toString('utf8');
        req.body = JSON.parse(rawString);
        resolve(req.body);
      } catch (err) {
        const parseErr = new Error('Invalid JSON payload');
        parseErr.statusCode = 400;
        reject(parseErr);
      }
    });

    req.on('error', (err) => {
      reject(err);
    });
  });
}

/**
 * Sends a standardized JSON response.
 * @param {import('http').ServerResponse} res 
 * @param {number} statusCode 
 * @param {any} data 
 */
function sendJson(res, statusCode, data) {
  if (res.writableEnded) return;
  const json = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(json),
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  });
  res.end(json);
}

/**
 * Sends a standardized JSON error response.
 * @param {import('http').ServerResponse} res 
 * @param {number} statusCode 
 * @param {string} message 
 * @param {any} [details] 
 */
function sendError(res, statusCode, message, details = null) {
  sendJson(res, statusCode, {
    success: false,
    error: message,
    details: details || undefined,
  });
}

module.exports = {
  parseJsonBody,
  sendJson,
  sendError,
  MAX_JSON_SIZE,
};

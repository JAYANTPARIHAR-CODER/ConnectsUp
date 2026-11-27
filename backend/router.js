const url = require('url');
const path = require('path');
const fs = require('fs');
const { sendError } = require('./utils/bodyParser');

class Router {
  constructor() {
    this.routes = [];
  }

  add(method, pattern, handler) {
    // Convert path with params like /api/posts/:id into regex
    const paramNames = [];
    const regexPattern = pattern.replace(/:([a-zA-Z0-9_]+)/g, (_, paramName) => {
      paramNames.push(paramName);
      return '([^/]+)';
    });

    const regex = new RegExp(`^${regexPattern}$`);
    this.routes.push({
      method: method.toUpperCase(),
      pattern,
      regex,
      paramNames,
      handler,
    });
  }

  get(pattern, handler) { this.add('GET', pattern, handler); }
  post(pattern, handler) { this.add('POST', pattern, handler); }
  patch(pattern, handler) { this.add('PATCH', pattern, handler); }
  delete(pattern, handler) { this.add('DELETE', pattern, handler); }
  put(pattern, handler) { this.add('PUT', pattern, handler); }

  async handle(req, res) {
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost:3000'}`);
    const pathname = parsedUrl.pathname;
    const method = req.method.toUpperCase();

    // Attach parsed query parameters
    req.query = Object.fromEntries(parsedUrl.searchParams.entries());
    req.pathname = pathname;
    req.params = {};

    // Match route
    for (const route of this.routes) {
      if (route.method !== method) continue;

      const match = pathname.match(route.regex);
      if (match) {
        // Extract named parameters
        const values = match.slice(1);
        route.paramNames.forEach((name, index) => {
          req.params[name] = decodeURIComponent(values[index]);
        });

        try {
          await route.handler(req, res);
        } catch (err) {
          console.error(`[Router Error] ${method} ${pathname}:`, err);
          if (!res.writableEnded) {
            const statusCode = err.statusCode || 500;
            sendError(res, statusCode, err.message || 'Internal Server Error');
          }
        }
        return true;
      }
    }

    return false; // Route not found
  }
}

module.exports = Router;

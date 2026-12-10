// Request-logging middleware: one `http_request` line per finished request.

import type { RequestHandler } from 'express';
import { log } from '../logging/logger.js';

/** Successful GETs are skipped: clients poll every 1.5 s and would drown the log. */
export const requestLogger: RequestHandler = (req, res, next) => {
  const start = Date.now();
  // Capture now: mounted routers rewrite req.path while they handle the request.
  const path = req.path;
  res.on('finish', () => {
    if (req.method === 'GET' && res.statusCode < 400) return;
    log.info('http_request', {
      method: req.method,
      path,
      status: res.statusCode,
      ms: Date.now() - start,
    });
  });
  next();
};

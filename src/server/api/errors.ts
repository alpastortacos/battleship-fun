// HTTP errors: HttpError for HTTP-level failures, and the handler that maps every thrown
// error (GameError, HttpError, body-parser errors, bugs) to a response.

import type { NextFunction, Request, Response } from 'express';
import { GameError, type GameErrorKind } from '../game/errors.js';
import { log } from '../logging/logger.js';

/** An HTTP-level failure (404, bad token, malformed input), as opposed to a game-rule violation. */
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const GAME_ERROR_STATUS: Record<GameErrorKind, number> = { invalid: 400, forbidden: 403, conflict: 409 };

/** Expected rejections are logged as warnings; anything else is a bug and logged as an error. */
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof GameError || err instanceof HttpError) {
    const status = err instanceof GameError ? GAME_ERROR_STATUS[err.kind] : err.status;
    log.warn('request_rejected', { method: req.method, path: req.path, status, reason: err.message });
    res.status(status).json({ error: err.message });
    return;
  }
  // Client errors raised by middleware such as express.json (bad JSON, body too large, bad charset).
  const e = err as { status?: unknown; statusCode?: unknown; type?: unknown; message?: unknown };
  const clientStatus = typeof e?.status === 'number' ? e.status : e?.statusCode;
  if (typeof clientStatus === 'number' && clientStatus >= 400 && clientStatus < 500) {
    const reason = e.type === 'entity.parse.failed' ? 'malformed JSON body' : String(e.message ?? 'bad request');
    log.warn('request_rejected', { method: req.method, path: req.path, status: clientStatus, reason });
    res.status(clientStatus).json({ error: reason });
    return;
  }
  log.error('unhandled_error', { path: req.path, error: String((err as Error)?.stack ?? err) });
  res.status(500).json({ error: 'internal server error' });
}

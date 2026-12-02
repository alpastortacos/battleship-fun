// HTTP layer: routing, authentication by player token, and mapping errors to status codes.

import { randomUUID } from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import { GameError, type Match } from './game.js';
import { log } from './logger.js';
import { MatchStore } from './store.js';
import type { JoinResponse, PlayerId } from '../shared/types.js';

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const STATUS: Record<GameError['kind'], number> = { invalid: 400, forbidden: 403, conflict: 409 };

export function createApp(store = new MatchStore()) {
  const app = express();
  app.use(express.json());

  // Request logging. Successful GETs are skipped: clients poll every 1.5 s and would drown the log.
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      if (req.method === 'GET' && res.statusCode < 400) return;
      log.info('http_request', {
        method: req.method,
        path: req.path,
        status: res.statusCode,
        ms: Date.now() - start,
      });
    });
    next();
  });

  const findMatch = (req: Request): Match => {
    const match = store.get(String(req.params.id));
    if (!match) throw new HttpError(404, 'match not found');
    return match;
  };

  /** Resolves the calling player from the X-Player-Token header. */
  const authenticate = (req: Request): { match: Match; playerId: PlayerId } => {
    const match = findMatch(req);
    const player = match.playerByToken(req.header('X-Player-Token'));
    if (!player) throw new HttpError(403, 'invalid player token for this match');
    return { match, playerId: player.id };
  };

  const join = (match: Match): JoinResponse => {
    const token = randomUUID();
    const playerId = match.addPlayer(token);
    log.info('player_joined', { matchId: match.id, playerId });
    return { matchId: match.id, playerId, token };
  };

  app.post('/api/matches', (_req, res) => {
    const match = store.create();
    log.info('match_created', { matchId: match.id });
    res.status(201).json(join(match));
  });

  app.post('/api/matches/:id/join', (req, res) => {
    res.status(201).json(join(findMatch(req)));
  });

  app.get('/api/matches/:id', (req, res) => {
    const { match, playerId } = authenticate(req);
    res.json(match.viewFor(playerId));
  });

  app.post('/api/matches/:id/ships', (req, res) => {
    const { match, playerId } = authenticate(req);
    match.placeShips(playerId, req.body?.ships);
    log.info('ships_placed', { matchId: match.id, playerId, phase: match.phase });
    res.json(match.viewFor(playerId));
  });

  app.post('/api/matches/:id/shots', (req, res) => {
    const { match, playerId } = authenticate(req);
    const { row, col } = req.body ?? {};
    // No coercion: Number(null), Number('') etc. are 0, which would silently fire at A1.
    if (typeof row !== 'number' || typeof col !== 'number') {
      throw new HttpError(400, 'row and col must be numbers');
    }
    const result = match.fire(playerId, { row, col });
    log.info('shot', { matchId: match.id, playerId, row, col, result: result.result });
    if (result.winner) log.info('game_over', { matchId: match.id, winner: result.winner });
    res.json(result);
  });

  // Error handler: game rule violations are expected (warn); anything else is a bug (error).
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof GameError || err instanceof HttpError) {
      const status = err instanceof GameError ? STATUS[err.kind] : err.status;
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
  });

  return app;
}

// The /api/matches routes. Handlers stay thin: authenticate, call the engine, log, respond.

import { Router, type Request } from 'express';
import { authenticate, joinMatch } from '../auth/session.js';
import { TOKEN_HEADER } from '../entities/auth.js';
import { HttpError } from '../entities/errors.js';
import type { Match } from '../game/match.js';
import type { MatchStore } from '../game/store.js';
import { log } from '../logging/logger.js';

export function matchRoutes(store: MatchStore): Router {
  const router = Router();

  const findMatch = (req: Request): Match => {
    const match = store.get(String(req.params.id));
    if (!match) throw new HttpError(404, 'match not found');
    return match;
  };

  /** The match from the URL and the player calling it. */
  const caller = (req: Request) => {
    const match = findMatch(req);
    return { match, playerId: authenticate(match, req.header(TOKEN_HEADER)) };
  };

  router.post('/', (_req, res) => {
    const match = store.create();
    log.info('match_created', { matchId: match.id });
    res.status(201).json(joinMatch(match));
  });

  router.post('/:id/join', (req, res) => {
    res.status(201).json(joinMatch(findMatch(req)));
  });

  router.get('/:id', (req, res) => {
    const { match, playerId } = caller(req);
    res.json(match.viewFor(playerId));
  });

  router.post('/:id/ships', (req, res) => {
    const { match, playerId } = caller(req);
    match.placeShips(playerId, req.body?.ships);
    log.info('ships_placed', { matchId: match.id, playerId, phase: match.phase });
    res.json(match.viewFor(playerId));
  });

  router.post('/:id/shots', (req, res) => {
    const { match, playerId } = caller(req);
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

  return router;
}

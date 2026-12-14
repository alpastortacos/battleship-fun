// The /api/matches routes. The one place that ties the layers together for a request:
// check the request's shape, resolve the caller (auth/), apply the rules (game/), log, respond.

import { Router, type Request } from 'express';
import { TOKEN_HEADER, type JoinResponse } from '../../shared/types.js';
import type { SeatRegistry } from '../auth/seats.js';
import type { Match } from '../game/match.js';
import type { MatchStore } from '../game/store.js';
import { log } from '../logging/logger.js';
import { HttpError } from './errors.js';

export function matchRoutes(store: MatchStore, seats: SeatRegistry): Router {
  const router = Router();

  const findMatch = (req: Request): Match => {
    const match = store.get(String(req.params.id));
    if (!match) throw new HttpError(404, 'match not found');
    return match;
  };

  /** The match from the URL and the player calling it. */
  const caller = (req: Request) => {
    const match = findMatch(req);
    const playerId = seats.resolve(match.id, req.header(TOKEN_HEADER));
    if (!playerId) throw new HttpError(403, 'invalid player token for this match');
    return { match, playerId };
  };

  /** Takes the next free seat (GameError 'conflict' if full) and issues its token. */
  const join = (match: Match): JoinResponse => {
    const playerId = match.addPlayer();
    const token = seats.issue(match.id, playerId);
    log.info('player_joined', { matchId: match.id, playerId });
    return { matchId: match.id, playerId, token };
  };

  router.post('/', (_req, res) => {
    const match = store.create();
    log.info('match_created', { matchId: match.id });
    res.status(201).json(join(match));
  });

  router.post('/:id/join', (req, res) => {
    res.status(201).json(join(findMatch(req)));
  });

  router.get('/:id', (req, res) => {
    const { match, playerId } = caller(req);
    res.json(match.viewFor(playerId));
  });

  /** Frees the caller's seat and cancels their token; the match restarts for whoever joins next. */
  router.post('/:id/leave', (req, res) => {
    const { match, playerId } = caller(req);
    match.removePlayer(playerId);
    seats.revoke(match.id, req.header(TOKEN_HEADER)!);
    log.info('player_left', { matchId: match.id, playerId });
    res.status(204).end();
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

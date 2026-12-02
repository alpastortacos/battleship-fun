// Player login and authentication: a seat in a match is a random bearer token,
// sent back by the client in the TOKEN_HEADER header.

import { randomUUID } from 'node:crypto';
import type { JoinResponse, PlayerId } from '../../shared/types.js';
import type { PlayerToken } from '../entities/auth.js';
import { HttpError } from '../entities/errors.js';
import type { Match } from '../game/match.js';
import { log } from '../logging/logger.js';

/** Takes the next free seat in the match and issues its token. Throws GameError('conflict') if full. */
export function joinMatch(match: Match): JoinResponse {
  const token: PlayerToken = randomUUID();
  const playerId = match.addPlayer(token);
  log.info('player_joined', { matchId: match.id, playerId });
  return { matchId: match.id, playerId, token };
}

/** Resolves the calling player from their token, or throws a 403. */
export function authenticate(match: Match, token: PlayerToken | undefined): PlayerId {
  const player = match.playerByToken(token);
  if (!player) throw new HttpError(403, 'invalid player token for this match');
  return player.id;
}

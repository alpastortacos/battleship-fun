// Player login and authentication: a seat in a match is a random bearer token,
// sent back by the client as the X-Player-Token header.

import { randomUUID } from 'node:crypto';
import { HttpError } from '../api/errors.js';
import type { Match } from '../game/match.js';
import { log } from '../logging/logger.js';
import type { JoinResponse, PlayerId } from '../../shared/types.js';

export const TOKEN_HEADER = 'X-Player-Token';

/** Takes the next free seat in the match and issues its token. Throws GameError('conflict') if full. */
export function joinMatch(match: Match): JoinResponse {
  const token = randomUUID();
  const playerId = match.addPlayer(token);
  log.info('player_joined', { matchId: match.id, playerId });
  return { matchId: match.id, playerId, token };
}

/** Resolves the calling player from their token, or throws a 403. */
export function authenticate(match: Match, token: string | undefined): PlayerId {
  const player = match.playerByToken(token);
  if (!player) throw new HttpError(403, 'invalid player token for this match');
  return player.id;
}

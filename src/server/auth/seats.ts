// Who is calling: a seat in a match is a random bearer token, sent back by the client in
// the TOKEN_HEADER header (shared/types.ts). Knows nothing about HTTP, the engine or logging.

import { randomUUID } from 'node:crypto';
import type { PlayerId } from '../../shared/types.js';

/** Secret bearer token for one seat in one match (a random UUID). Never log it. */
export type PlayerToken = string;

/** Issues seat tokens and resolves them back to a player. In memory, like MatchStore. */
export class SeatRegistry {
  /** matchId → token → seat. */
  private seats = new Map<string, Map<PlayerToken, PlayerId>>();

  /** Creates the token for a seat the engine has just assigned. */
  issue(matchId: string, playerId: PlayerId): PlayerToken {
    const token = randomUUID();
    let byToken = this.seats.get(matchId);
    if (!byToken) this.seats.set(matchId, (byToken = new Map()));
    byToken.set(token, playerId);
    return token;
  }

  /** The seat this token holds in this match, or undefined for a missing, unknown or other-match token. */
  resolve(matchId: string, token: PlayerToken | undefined): PlayerId | undefined {
    return token ? this.seats.get(matchId)?.get(token) : undefined;
  }

  /** Cancels a seat's token when its player leaves; the token resolves to nothing afterwards. */
  revoke(matchId: string, token: PlayerToken): void {
    this.seats.get(matchId)?.delete(token);
  }
}

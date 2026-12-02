// Server-side match state. Data shapes only: the rules that change them live in game/match.ts.

import type { PlayerId, Shot, ShipPlacement } from '../../shared/types.js';
import type { PlayerToken } from './auth.js';

/** A placed ship and which of its cells have been hit. Cell sets hold coordKey ("row,col") strings. */
export interface Ship {
  placement: ShipPlacement;
  cells: Set<string>;
  hits: Set<string>;
}

/** One seat in a match. Never sent to a client as-is (it holds the token and ship positions). */
export interface PlayerState {
  id: PlayerId;
  token: PlayerToken;
  /** null until the fleet is placed. */
  ships: Ship[] | null;
  /** Shots this player fired at the opponent, in order. */
  shots: Shot[];
  /** coordKeys of `shots`, for duplicate detection. */
  shotKeys: Set<string>;
}

/** Everything the server stores about one match. */
export interface MatchState {
  readonly id: string;
  readonly players: PlayerState[];
  currentTurn: PlayerId;
  winner: PlayerId | null;
}

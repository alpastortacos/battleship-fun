// Types shared by the server and the client (the API contract).

export const BOARD_SIZE = 10;
export const SHIP_LENGTHS = [5, 4, 4, 3, 2] as const;

export type PlayerId = 1 | 2;
export type Orientation = 'H' | 'V';

export interface Coord {
  row: number;
  col: number;
}

export interface ShipPlacement extends Coord {
  length: number;
  orientation: Orientation;
}

export type Phase = 'waiting_for_opponent' | 'placing' | 'playing' | 'finished';

export type ShotOutcome = 'miss' | 'hit' | 'sunk';

export interface Shot extends Coord {
  result: ShotOutcome;
}

export interface ShotResponse {
  result: ShotOutcome;
  sunkLength?: number;
  winner?: PlayerId;
}

/** Request header carrying the player's seat token (from JoinResponse.token) on every match call. */
export const TOKEN_HEADER = 'X-Player-Token';

export interface JoinResponse {
  matchId: string;
  playerId: PlayerId;
  token: string;
}

/**
 * Everything one player is allowed to see. It never contains the
 * opponent's ship positions; the only information about them is the
 * results of this player's own shots.
 */
export interface PlayerView {
  matchId: string;
  phase: Phase;
  you: PlayerId;
  currentTurn: PlayerId | null;
  winner: PlayerId | null;
  myShipsPlaced: boolean;
  opponentShipsPlaced: boolean;
  myShips: ShipPlacement[];
  /** Shots the opponent fired at my board. */
  opponentShots: Shot[];
  /** Shots I fired at the opponent's board. */
  myShots: Shot[];
}

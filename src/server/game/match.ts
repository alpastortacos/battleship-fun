// Pure game engine: all Battleship rules live here, independent of HTTP.

import { coordKey, inBounds, shipCells, validateFleet } from '../../shared/fleet.js';
import {
  type Coord,
  type Phase,
  type PlayerId,
  type PlayerView,
  type Shot,
  type ShipPlacement,
  type ShotResponse,
} from '../../shared/types.js';

/** Error categories; the HTTP layer maps them to status codes. */
export type GameErrorKind = 'invalid' | 'forbidden' | 'conflict';

export class GameError extends Error {
  constructor(public kind: GameErrorKind, message: string) {
    super(message);
  }
}

interface Ship {
  placement: ShipPlacement;
  cells: Set<string>; // "row,col" keys
  hits: Set<string>;
}

interface PlayerState {
  id: PlayerId;
  token: string;
  ships: Ship[] | null; // null until placed
  shots: Shot[]; // shots this player fired at the opponent
  shotKeys: Set<string>;
}

const key = coordKey;

export class Match {
  readonly players: PlayerState[] = [];
  currentTurn: PlayerId = 1; // player 1 always fires first
  winner: PlayerId | null = null;

  constructor(readonly id: string) {}

  get phase(): Phase {
    if (this.winner) return 'finished';
    if (this.players.length < 2) return 'waiting_for_opponent';
    if (this.players.some((p) => !p.ships)) return 'placing';
    return 'playing';
  }

  addPlayer(token: string): PlayerId {
    if (this.players.length >= 2) throw new GameError('conflict', 'match is full');
    const id = (this.players.length + 1) as PlayerId;
    this.players.push({ id, token, ships: null, shots: [], shotKeys: new Set() });
    return id;
  }

  playerByToken(token: string | undefined): PlayerState | undefined {
    return token ? this.players.find((p) => p.token === token) : undefined;
  }

  private opponentOf(id: PlayerId): PlayerState | undefined {
    return this.players.find((p) => p.id !== id);
  }

  placeShips(playerId: PlayerId, ships: unknown): void {
    const player = this.players.find((p) => p.id === playerId)!;
    if (player.ships) throw new GameError('conflict', 'ships already placed');
    if (this.phase === 'finished') throw new GameError('conflict', 'match is over');

    const error = validateFleet(ships);
    if (error) throw new GameError('invalid', error);

    player.ships = (ships as ShipPlacement[]).map((s) => {
      const placement = { length: s.length, row: s.row, col: s.col, orientation: s.orientation };
      return { placement, cells: new Set(shipCells(placement).map(key)), hits: new Set() };
    });
  }

  fire(playerId: PlayerId, target: Coord): ShotResponse {
    if (this.phase !== 'playing') {
      throw new GameError('conflict', `cannot fire during phase "${this.phase}"`);
    }
    if (this.currentTurn !== playerId) throw new GameError('forbidden', 'not your turn');
    if (!inBounds(target)) throw new GameError('invalid', 'target is off the board');

    const shooter = this.players.find((p) => p.id === playerId)!;
    const k = key(target);
    if (shooter.shotKeys.has(k)) throw new GameError('invalid', 'already fired at that cell');

    const opponent = this.opponentOf(playerId)!;
    const ship = opponent.ships!.find((s) => s.cells.has(k));

    let response: ShotResponse;
    if (!ship) {
      response = { result: 'miss' };
    } else {
      ship.hits.add(k);
      response =
        ship.hits.size === ship.cells.size
          ? { result: 'sunk', sunkLength: ship.placement.length }
          : { result: 'hit' };
    }

    shooter.shotKeys.add(k);
    shooter.shots.push({ row: target.row, col: target.col, result: response.result });

    // Mark the whole sunk ship, not just the final shot. Its other cells were already hit,
    // so this reveals nothing new to the shooter.
    if (ship && response.result === 'sunk') {
      for (const shot of shooter.shots) {
        if (ship.cells.has(key(shot))) shot.result = 'sunk';
      }
    }

    if (opponent.ships!.every((s) => s.hits.size === s.cells.size)) {
      this.winner = playerId;
      response.winner = playerId;
    } else {
      this.currentTurn = opponent.id;
    }
    return response;
  }

  /** The only way state leaves the engine: a view scoped to one player. */
  viewFor(playerId: PlayerId): PlayerView {
    const me = this.players.find((p) => p.id === playerId)!;
    const opponent = this.opponentOf(playerId);
    return {
      matchId: this.id,
      phase: this.phase,
      you: playerId,
      currentTurn: this.phase === 'playing' ? this.currentTurn : null,
      winner: this.winner,
      myShipsPlaced: !!me.ships,
      opponentShipsPlaced: !!opponent?.ships,
      myShips: me.ships?.map((s) => s.placement) ?? [],
      opponentShots: opponent?.shots ?? [],
      myShots: me.shots,
    };
  }
}

export { shipCells, validateFleet };

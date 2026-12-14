import { describe, expect, it } from 'vitest';
import { GameError } from '../src/server/game/errors.js';
import { Match } from '../src/server/game/match.js';
import { shipCells, validateFleet } from '../src/shared/fleet.js';
import type { ShipPlacement } from '../src/shared/types.js';

// One ship per row, all starting at column 0.
const FLEET: ShipPlacement[] = [
  { length: 5, row: 0, col: 0, orientation: 'H' },
  { length: 4, row: 1, col: 0, orientation: 'H' },
  { length: 4, row: 2, col: 0, orientation: 'H' },
  { length: 3, row: 3, col: 0, orientation: 'H' },
  { length: 2, row: 4, col: 0, orientation: 'H' },
];

function readyMatch(): Match {
  const m = new Match('TEST');
  m.addPlayer();
  m.addPlayer();
  m.placeShips(1, FLEET);
  m.placeShips(2, FLEET);
  return m;
}

function expectGameError(fn: () => unknown, kind: GameError['kind']) {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(GameError);
    expect((e as GameError).kind).toBe(kind);
    return;
  }
  throw new Error('expected a GameError');
}

describe('fleet validation', () => {
  it('accepts a valid fleet', () => {
    expect(validateFleet(FLEET)).toBeNull();
  });

  it('rejects overlapping ships', () => {
    const fleet = [...FLEET];
    fleet[4] = { length: 2, row: 0, col: 2, orientation: 'V' }; // crosses the 5-ship
    expect(validateFleet(fleet)).toMatch(/overlap/);
  });

  it('rejects ships that go off the board', () => {
    const fleet = [...FLEET];
    fleet[0] = { length: 5, row: 0, col: 7, orientation: 'H' };
    expect(validateFleet(fleet)).toMatch(/does not fit/);
    fleet[0] = { length: 5, row: 7, col: 9, orientation: 'V' };
    expect(validateFleet(fleet)).toMatch(/does not fit/);
  });

  it('rejects the wrong set of ships', () => {
    expect(validateFleet(FLEET.slice(0, 4))).toMatch(/exactly/);
    expect(validateFleet([...FLEET.slice(0, 4), { ...FLEET[4], length: 3 }])).toMatch(/exactly/);
  });

  it('does not allow placing ships twice', () => {
    const m = readyMatch();
    expectGameError(() => m.placeShips(1, FLEET), 'conflict');
  });
});

describe('leaving', () => {
  it('frees the seat and restarts the game, keeping the stayer’s fleet', () => {
    const m = readyMatch();
    m.fire(1, { row: 0, col: 0 }); // hit
    m.fire(2, { row: 9, col: 9 }); // miss

    m.removePlayer(2);
    expect(m.phase).toBe('waiting_for_opponent');
    const view = m.viewFor(1);
    expect(view).toMatchObject({ myShipsPlaced: true, myShots: [], opponentShots: [], winner: null });
    expect(view.myShips).toEqual(FLEET);

    expect(m.addPlayer()).toBe(2);
    expect(m.phase).toBe('placing');
    m.placeShips(2, FLEET);
    expect(m.currentTurn).toBe(1);
    // The earlier hit on player 2's old fleet is gone, so the same cell can be fired at again.
    expect(m.fire(1, { row: 0, col: 0 }).result).toBe('hit');
  });

  it('gives seat 1 to the next player when player 1 leaves, and they fire first', () => {
    const m = readyMatch();
    m.removePlayer(1);
    expect(m.addPlayer()).toBe(1);
    m.placeShips(1, FLEET);
    expect(m.phase).toBe('playing');
    expectGameError(() => m.fire(2, { row: 0, col: 0 }), 'forbidden');
    expect(m.fire(1, { row: 0, col: 0 }).result).toBe('hit');
  });

  it('clears the winner and sunk ships when a player leaves a finished match', () => {
    const m = readyMatch();
    const targets = FLEET.flatMap(shipCells);
    targets.forEach((t, i) => {
      m.fire(1, t);
      if (i < targets.length - 1) m.fire(2, { row: 5 + Math.floor(i / 10), col: i % 10 }); // rows 5-9 are empty
    });
    expect(m.phase).toBe('finished');

    m.removePlayer(1);
    expect(m.winner).toBeNull();
    expect(m.addPlayer()).toBe(1);
    m.placeShips(1, FLEET);
    expect(m.phase).toBe('playing'); // player 2's fleet is whole again
  });
});

describe('turns and shots', () => {
  it('rejects shots before both players have placed ships', () => {
    const m = new Match('TEST');
    m.addPlayer();
    m.addPlayer();
    m.placeShips(1, FLEET);
    expect(m.phase).toBe('placing');
    expectGameError(() => m.fire(1, { row: 0, col: 0 }), 'conflict');
  });

  it('rejects a third player', () => {
    const m = readyMatch();
    expectGameError(() => m.addPlayer(), 'conflict');
  });

  it('starts with player 1 and alternates after every valid shot (hit or miss)', () => {
    const m = readyMatch();
    expect(m.currentTurn).toBe(1);
    expectGameError(() => m.fire(2, { row: 9, col: 9 }), 'forbidden');

    expect(m.fire(1, { row: 0, col: 0 }).result).toBe('hit');
    expect(m.currentTurn).toBe(2); // a hit does not grant an extra turn
    expect(m.fire(2, { row: 9, col: 9 }).result).toBe('miss');
    expect(m.currentTurn).toBe(1);
  });

  it('rejects duplicate and off-board shots without using the turn', () => {
    const m = readyMatch();
    m.fire(1, { row: 9, col: 9 });
    m.fire(2, { row: 9, col: 9 });
    expectGameError(() => m.fire(1, { row: 9, col: 9 }), 'invalid');
    expectGameError(() => m.fire(1, { row: 10, col: 0 }), 'invalid');
    expect(m.currentTurn).toBe(1);
  });

  it('reports a sunk ship', () => {
    const m = readyMatch();
    m.fire(1, { row: 4, col: 0 });
    m.fire(2, { row: 9, col: 9 });
    expect(m.fire(1, { row: 4, col: 1 })).toEqual({ result: 'sunk', sunkLength: 2 });
  });

  it('declares a winner when all ship cells are hit and then ends the match', () => {
    const m = readyMatch();
    const targets = FLEET.flatMap(shipCells);
    let miss = 0;
    let last;
    for (const t of targets) {
      last = m.fire(1, t);
      if (m.phase === 'finished') break;
      m.fire(2, { row: 5 + Math.floor(miss / 10), col: miss++ % 10 }); // player 2 keeps missing (rows 5-9 are empty)
    }
    expect(last?.winner).toBe(1);
    expect(m.phase).toBe('finished');
    expect(m.winner).toBe(1);
    expectGameError(() => m.fire(2, { row: 8, col: 0 }), 'conflict');
  });
});

describe('player view', () => {
  it('never includes opponent ship positions', () => {
    const m = readyMatch();
    m.fire(1, { row: 0, col: 0 });
    const view = m.viewFor(2);
    expect(view.myShips).toHaveLength(5);
    expect(view.opponentShots).toEqual([{ row: 0, col: 0, result: 'hit' }]);
    // Player 1's view exposes their own ships and only the cells they fired at.
    const v1 = m.viewFor(1);
    expect(v1.myShots).toEqual([{ row: 0, col: 0, result: 'hit' }]);
    expect(Object.keys(v1)).not.toContain('opponentShips');
  });
});

describe('sunk marking', () => {
  it('marks every cell of a sunk ship as sunk in both players\' views', () => {
    const m = readyMatch();
    m.fire(1, { row: 4, col: 0 }); // hit the length-2 ship
    m.fire(2, { row: 9, col: 9 }); // miss
    expect(m.viewFor(1).myShots[0].result).toBe('hit');

    const res = m.fire(1, { row: 4, col: 1 }); // sinks it
    expect(res).toMatchObject({ result: 'sunk', sunkLength: 2 });
    const expected = [
      { row: 4, col: 0, result: 'sunk' },
      { row: 4, col: 1, result: 'sunk' },
    ];
    expect(m.viewFor(1).myShots).toEqual(expected);
    expect(m.viewFor(2).opponentShots).toEqual(expected);
  });

  it('leaves hits on other ships untouched', () => {
    const m = readyMatch();
    m.fire(1, { row: 3, col: 0 }); // hit the length-3 ship
    m.fire(2, { row: 9, col: 9 });
    m.fire(1, { row: 4, col: 0 });
    m.fire(2, { row: 9, col: 8 });
    m.fire(1, { row: 4, col: 1 }); // sink the length-2 ship
    expect(m.viewFor(1).myShots[0]).toEqual({ row: 3, col: 0, result: 'hit' });
  });
});

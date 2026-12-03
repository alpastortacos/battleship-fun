import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { clearSession, loadSession, saveSession } from '../src/client/api/session';
import { coordName } from '../src/client/components/coords';
import { hitCount, ownCell, shotMessage, statusText, targetCell } from '../src/client/views/game/game.logic';
import { placementStatus, remainingShips } from '../src/client/views/placement/placement.logic';
import type { PlayerView } from '../src/shared/types';

const view = (over: Partial<PlayerView>): PlayerView => ({
  matchId: 'ABC123',
  phase: 'playing',
  you: 1,
  currentTurn: 1,
  winner: null,
  myShipsPlaced: true,
  opponentShipsPlaced: true,
  myShips: [],
  opponentShots: [],
  myShots: [],
  ...over,
});

describe('coordName', () => {
  it('labels columns A-J and rows 1-10', () => {
    expect(coordName(0, 0)).toBe('A1');
    expect(coordName(9, 9)).toBe('J10');
  });
});

describe('remainingShips', () => {
  it('removes one ship per placed length, keeping duplicates', () => {
    expect(remainingShips([])).toEqual([5, 4, 4, 3, 2]);
    expect(remainingShips([{ length: 4, row: 0, col: 0, orientation: 'H' }])).toEqual([5, 4, 3, 2]);
  });
});

describe('placementStatus', () => {
  it('reflects whether the opponent has joined and placed', () => {
    expect(placementStatus(view({ phase: 'waiting_for_opponent' }))).toMatch(/place your ships now/);
    expect(placementStatus(view({ phase: 'placing', opponentShipsPlaced: true }))).toMatch(/opponent is ready/);
    expect(placementStatus(view({ phase: 'placing', opponentShipsPlaced: false }))).toBe('Place your ships.');
  });
});

describe('ownCell and targetCell', () => {
  it('draws own ships with incoming shots on top', () => {
    expect(ownCell(true, undefined)).toEqual({ className: 'ship ', label: undefined });
    expect(ownCell(true, 'sunk')).toEqual({ className: 'ship sunk', label: '✕' });
    expect(ownCell(false, 'miss')).toEqual({ className: ' miss', label: '•' });
  });

  it('shows only fired-at cells on the target board', () => {
    expect(targetCell(undefined)).toEqual({ className: 'unknown', label: undefined });
    expect(targetCell('hit')).toEqual({ className: 'hit', label: '✕' });
  });
});

describe('statusText', () => {
  it('covers each phase and turn', () => {
    expect(statusText(view({ phase: 'waiting_for_opponent', currentTurn: null }))).toMatch(/opponent to join/);
    expect(statusText(view({ phase: 'placing', currentTurn: null }))).toMatch(/place their ships/);
    expect(statusText(view({}))).toMatch(/Your turn/);
    expect(statusText(view({ currentTurn: 2 }))).toMatch(/Opponent's turn/);
    expect(statusText(view({ phase: 'finished', winner: 1 }))).toMatch(/You won/);
    expect(statusText(view({ phase: 'finished', winner: 2 }))).toMatch(/You lost/);
  });
});

describe('shotMessage and hitCount', () => {
  it('describes each result', () => {
    expect(shotMessage(0, 0, { result: 'miss' })).toBe('A1: miss.');
    expect(shotMessage(1, 2, { result: 'hit' })).toBe('C2: hit!');
    expect(shotMessage(0, 0, { result: 'sunk', sunkLength: 3 })).toMatch(/sank a ship of length 3/);
  });

  it('counts hits and sunk cells, not misses', () => {
    expect(
      hitCount([
        { row: 0, col: 0, result: 'miss' },
        { row: 0, col: 1, result: 'hit' },
        { row: 0, col: 2, result: 'sunk' },
      ]),
    ).toBe(2);
  });
});

describe('loadSession', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    globalThis.sessionStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    } as Storage;
  });
  afterEach(() => clearSession());

  it('round-trips a valid session', () => {
    const s = { matchId: 'ABC123', playerId: 1, token: 't' };
    saveSession(s);
    expect(loadSession()).toEqual(s);
  });

  it('returns null and clears the entry for corrupt or wrong-shaped data', () => {
    for (const raw of ['{not json', '"a string"', '{"matchId":"X"}']) {
      sessionStorage.setItem('battleship-session', raw);
      expect(loadSession()).toBeNull();
      expect(sessionStorage.getItem('battleship-session')).toBeNull();
    }
  });
});

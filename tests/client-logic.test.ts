import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { matchClient } from '../src/client/api/matches';
import { connectionWarning, pickScreen } from '../src/client/app/screen';
import type { MatchState } from '../src/client/app/useMatch';
import { clearSession, loadSession, saveSession, type Session } from '../src/client/session/session';
import { coordName } from '../src/client/shared/grid/coords';
import {
  hitCount,
  ownCell,
  shipCellSet,
  shotMessage,
  showLastShot,
  statusClass,
  statusText,
  targetCell,
} from '../src/client/views/game/game.logic';
import { placementCell, placementStatus, remainingShips } from '../src/client/views/placement/placement.logic';
import { coordKey } from '../src/shared/fleet';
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

const SESSION: Session = { matchId: 'ABC123', playerId: 1, token: 'tok' };

const CLIENT = matchClient(SESSION);
const state = (over: Partial<MatchState>): MatchState => ({
  session: SESSION,
  client: CLIENT,
  view: null,
  error: null,
  notice: null,
  ...over,
});

describe('pickScreen', () => {
  it('goes lobby → loading → placement → game, carrying each screen its data', () => {
    expect(pickScreen(state({ session: null, client: null, notice: 'gone' }))).toEqual({ kind: 'lobby', notice: 'gone' });
    expect(pickScreen(state({}))).toEqual({ kind: 'loading', error: null });
    expect(pickScreen(state({ error: 'offline' }))).toEqual({ kind: 'loading', error: 'offline' });

    const unplaced = view({ phase: 'placing', myShipsPlaced: false });
    expect(pickScreen(state({ view: unplaced }))).toEqual({ kind: 'placement', client: CLIENT, view: unplaced });
    const placed = view({ phase: 'placing', myShipsPlaced: true });
    expect(pickScreen(state({ view: placed }))).toEqual({ kind: 'game', client: CLIENT, view: placed });
  });
});

describe('connectionWarning', () => {
  it('warns only when a poll failed while a match is on screen', () => {
    expect(connectionWarning(state({ view: view({}), error: 'offline' }))).toBe('Connection problem: offline');
    expect(connectionWarning(state({ view: view({}) }))).toBeNull(); // no error
    expect(connectionWarning(state({ error: 'offline' }))).toBeNull(); // still loading: the loading screen shows it
    expect(connectionWarning(state({ session: null, client: null, error: 'x' }))).toBeNull(); // lobby
  });
});

describe('matchClient', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('binds the match id and token into each route', async () => {
    const fetchMock = vi.fn(async () => new Response('{"result":"miss"}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await matchClient(SESSION).fire(2, 3);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/matches/ABC123/shots',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'X-Player-Token': 'tok' }),
        body: JSON.stringify({ row: 2, col: 3 }),
      }),
    );
  });

  it('leaves with the token and accepts an empty 204 response', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(matchClient(SESSION).leave()).resolves.not.toThrow();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/matches/ABC123/leave',
      expect.objectContaining({ method: 'POST', headers: expect.objectContaining({ 'X-Player-Token': 'tok' }) }),
    );
  });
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

describe('placementCell', () => {
  it('marks placed ship cells and leaves water plain', () => {
    expect(placementCell(true)).toEqual({ className: 'ship' });
    expect(placementCell(false)).toEqual({ className: '' });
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

describe('statusClass', () => {
  it('highlights the player turn and the finished game', () => {
    expect(statusClass(view({}))).toBe('status my-turn');
    expect(statusClass(view({ currentTurn: 2 }))).toBe('status');
    expect(statusClass(view({ phase: 'finished', winner: 1 }))).toBe('status over');
  });
});

describe('showLastShot', () => {
  it('hides the last-shot line once the board is clear (opponent left, match restarted)', () => {
    expect(showLastShot(view({ myShots: [{ row: 0, col: 0, result: 'miss' }] }))).toBe(true);
    expect(showLastShot(view({ phase: 'waiting_for_opponent', myShots: [] }))).toBe(false);
  });
});

describe('shipCellSet', () => {
  it('collects every cell covered by each ship', () => {
    const cells = shipCellSet([
      { length: 2, row: 0, col: 0, orientation: 'H' },
      { length: 3, row: 2, col: 5, orientation: 'V' },
    ]);
    expect(cells.size).toBe(5);
    expect(cells.has(coordKey({ row: 0, col: 1 }))).toBe(true);
    expect(cells.has(coordKey({ row: 4, col: 5 }))).toBe(true);
    expect(cells.has(coordKey({ row: 1, col: 0 }))).toBe(false);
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
    const s: Session = { matchId: 'ABC123', playerId: 1, token: 't' };
    saveSession(s);
    expect(loadSession()).toEqual(s);
  });

  it('returns null and clears the entry for corrupt or wrong-shaped data', () => {
    for (const raw of ['{not json', '"a string"', '{"matchId":"X"}', '{"matchId":"X","token":"t","playerId":3}']) {
      sessionStorage.setItem('battleship-session', raw);
      expect(loadSession()).toBeNull();
      expect(sessionStorage.getItem('battleship-session')).toBeNull();
    }
  });
});

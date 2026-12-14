import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/server/api/app.js';
import type { ShipPlacement } from '../src/shared/types.js';

beforeAll(() => {
  process.env.LOG_SILENT = '1';
});

const P1_FLEET: ShipPlacement[] = [
  { length: 5, row: 0, col: 0, orientation: 'H' },
  { length: 4, row: 1, col: 0, orientation: 'H' },
  { length: 4, row: 2, col: 0, orientation: 'H' },
  { length: 3, row: 3, col: 0, orientation: 'H' },
  { length: 2, row: 4, col: 0, orientation: 'H' },
];
// Player 2 uses a distinctive vertical layout so leaks are easy to detect.
const P2_FLEET: ShipPlacement[] = [
  { length: 5, row: 5, col: 9, orientation: 'V' },
  { length: 4, row: 5, col: 8, orientation: 'V' },
  { length: 4, row: 5, col: 7, orientation: 'V' },
  { length: 3, row: 5, col: 6, orientation: 'V' },
  { length: 2, row: 5, col: 5, orientation: 'V' },
];

let app: ReturnType<typeof createApp>;
beforeEach(() => {
  app = createApp();
});

async function setupMatch() {
  const created = await request(app).post('/api/matches').expect(201);
  const { matchId, token: t1 } = created.body;
  const joined = await request(app).post(`/api/matches/${matchId}/join`).expect(201);
  const t2 = joined.body.token;
  return { matchId, t1, t2 };
}

describe('HTTP API', () => {
  it('plays a full match from create to win', async () => {
    const { matchId, t1, t2 } = await setupMatch();
    const url = `/api/matches/${matchId}`;

    let view = await request(app).get(url).set('X-Player-Token', t1).expect(200);
    expect(view.body.phase).toBe('placing');

    await request(app).post(`${url}/ships`).set('X-Player-Token', t1).send({ ships: P1_FLEET }).expect(200);
    await request(app).post(`${url}/ships`).set('X-Player-Token', t2).send({ ships: P2_FLEET }).expect(200);

    view = await request(app).get(url).set('X-Player-Token', t2).expect(200);
    expect(view.body).toMatchObject({ phase: 'playing', currentTurn: 1, you: 2 });

    // Player 2 cannot shoot first.
    await request(app).post(`${url}/shots`).set('X-Player-Token', t2).send({ row: 0, col: 0 }).expect(403);

    const targets = P2_FLEET.flatMap((s) =>
      Array.from({ length: s.length }, (_, i) => ({ row: s.row + i, col: s.col })),
    );
    let last;
    for (let i = 0; i < targets.length; i++) {
      last = await request(app).post(`${url}/shots`).set('X-Player-Token', t1).send(targets[i]).expect(200);
      if (last.body.winner) break;
      await request(app).post(`${url}/shots`).set('X-Player-Token', t2).send({ row: 5 + Math.floor(i / 10), col: i % 10 }).expect(200); // P1 rows 5-9 are empty
    }
    expect(last!.body.winner).toBe(1);

    view = await request(app).get(url).set('X-Player-Token', t2).expect(200);
    expect(view.body).toMatchObject({ phase: 'finished', winner: 1 });
  });

  it('rejects invalid tokens, unknown matches, and a third player', async () => {
    const { matchId } = await setupMatch();
    await request(app).get(`/api/matches/${matchId}`).set('X-Player-Token', 'nope').expect(403);
    await request(app).get(`/api/matches/${matchId}`).expect(403);
    await request(app).get('/api/matches/ZZZZZZ').set('X-Player-Token', 'x').expect(404);
    await request(app).post(`/api/matches/${matchId}/join`).expect(409);
  });

  it('lets a new player join after one leaves, restarting the game', async () => {
    const { matchId, t1, t2 } = await setupMatch();
    const url = `/api/matches/${matchId}`;
    await request(app).post(`${url}/ships`).set('X-Player-Token', t1).send({ ships: P1_FLEET }).expect(200);
    await request(app).post(`${url}/ships`).set('X-Player-Token', t2).send({ ships: P2_FLEET }).expect(200);
    await request(app).post(`${url}/shots`).set('X-Player-Token', t1).send({ row: 5, col: 9 }).expect(200);

    await request(app).post(`${url}/leave`).set('X-Player-Token', 'nope').expect(403);
    await request(app).post(`${url}/leave`).set('X-Player-Token', t2).expect(204);
    await request(app).get(url).set('X-Player-Token', t2).expect(403); // the leaver's token is cancelled

    let view = await request(app).get(url).set('X-Player-Token', t1).expect(200);
    expect(view.body).toMatchObject({ phase: 'waiting_for_opponent', myShipsPlaced: true, myShots: [], winner: null });

    const joined = await request(app).post(`${url}/join`).expect(201);
    expect(joined.body.playerId).toBe(2);
    const t3 = joined.body.token;
    view = await request(app).get(url).set('X-Player-Token', t1).expect(200);
    expect(view.body.phase).toBe('placing');

    await request(app).post(`${url}/ships`).set('X-Player-Token', t3).send({ ships: P2_FLEET }).expect(200);
    const shot = await request(app).post(`${url}/shots`).set('X-Player-Token', t1).send({ row: 5, col: 9 }).expect(200);
    expect(shot.body.result).toBe('hit'); // same cell as before the restart is allowed again
  });

  it('rejects an invalid fleet with 400', async () => {
    const { matchId, t1 } = await setupMatch();
    const res = await request(app)
      .post(`/api/matches/${matchId}/ships`)
      .set('X-Player-Token', t1)
      .send({ ships: P1_FLEET.slice(0, 3) })
      .expect(400);
    expect(res.body.error).toMatch(/exactly/);
  });

  it('never exposes undiscovered opponent ship cells', async () => {
    const { matchId, t1, t2 } = await setupMatch();
    const url = `/api/matches/${matchId}`;
    await request(app).post(`${url}/ships`).set('X-Player-Token', t1).send({ ships: P1_FLEET });
    await request(app).post(`${url}/ships`).set('X-Player-Token', t2).send({ ships: P2_FLEET });
    await request(app).post(`${url}/shots`).set('X-Player-Token', t1).send({ row: 5, col: 9 }); // one hit

    const { body } = await request(app).get(url).set('X-Player-Token', t1).expect(200);
    // Every coordinate in the response that isn't player 1's own data must be a shot they fired.
    expect(body.myShots).toEqual([{ row: 5, col: 9, result: 'hit' }]);
    const json = JSON.stringify(body);
    for (const ship of P2_FLEET) {
      // P2 ships are vertical in columns 5-9; P1 has none there, so any such placement is a leak.
      expect(json).not.toContain(`"col":${ship.col},"orientation":"V"`);
    }
    expect(body.myShips).toEqual(P1_FLEET);
  });

  it('rejects non-numeric shot coordinates without using the turn', async () => {
    const { matchId, t1, t2 } = await setupMatch();
    const url = `/api/matches/${matchId}`;
    await request(app).post(`${url}/ships`).set('X-Player-Token', t1).send({ ships: P1_FLEET });
    await request(app).post(`${url}/ships`).set('X-Player-Token', t2).send({ ships: P2_FLEET });

    for (const body of [{ row: null, col: '' }, { row: '0', col: '0' }, {}, { row: false, col: [] }]) {
      await request(app).post(`${url}/shots`).set('X-Player-Token', t1).send(body).expect(400);
    }
    const { body } = await request(app).get(url).set('X-Player-Token', t1).expect(200);
    expect(body).toMatchObject({ currentTurn: 1, myShots: [] });
  });

  it('maps body-parser errors to 4xx, not 500', async () => {
    const { matchId, t1 } = await setupMatch();
    const url = `/api/matches/${matchId}/ships`;
    const bad = await request(app)
      .post(url)
      .set('X-Player-Token', t1)
      .set('Content-Type', 'application/json')
      .send('{bad')
      .expect(400);
    expect(bad.body.error).toBe('malformed JSON body');

    await request(app)
      .post(url)
      .set('X-Player-Token', t1)
      .send({ ships: [], padding: 'x'.repeat(200 * 1024) })
      .expect(413);
  });

  it('logs the full request path, not the router-relative one', async () => {
    delete process.env.LOG_SILENT;
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      await request(app).post('/api/matches').expect(201);
      const lines = spy.mock.calls.map(([line]) => JSON.parse(String(line)));
      expect(lines.find((l) => l.event === 'http_request')).toMatchObject({ method: 'POST', path: '/api/matches' });
    } finally {
      spy.mockRestore();
      process.env.LOG_SILENT = '1';
    }
  });
});

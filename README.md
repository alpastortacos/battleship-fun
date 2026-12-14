# Battleship

Two-player Battleship: an Express + TypeScript API and a React (Vite) UI. The server owns every rule. Each browser tab is one player.

## Run it

Requires Node 20+.

```bash
npm install
npm run dev        # API on :3001, UI on http://localhost:5173 (Vite proxies /api)
npm test           # all tests (run from PowerShell or cmd, not Git Bash)
npm run typecheck
```

Open http://localhost:5173 in two tabs. Tab A clicks **Create match** and copies the code from the header. Tab B pastes it and clicks **Join**. Both place ships (**Random** is quickest), then take turns firing.

## How it works

```
 Browser tab (src/client)                     Express server (src/server)
 useMatch     state + polls every 1.5s         api/      routes, error → status mapping
 screen.ts    decides which screen shows       auth/     token → player id
 App.tsx      renders it                       game/     Match: every rule + viewFor
 views/       Lobby · Placement · Game         logging/  one JSON line per event
 api/         HTTP calls, token attached  ───►  /api/matches/...   (X-Player-Token)

                    src/shared: API types + fleet validation, used by both sides
```

- **The server is authoritative.** All rules live in `Match` ([src/server/game/match.ts](src/server/game/match.ts)). It throws `GameError` with a kind, and the API maps the kind to 400, 403 or 409. The engine knows nothing about HTTP.
- **No cheating by design.** `Match.viewFor(playerId)` is the only way state leaves the server. It never includes the opponent's ship positions.
- **One token per seat.** Creating or joining a match returns a random UUID. The client sends it as `X-Player-Token`, and a missing or wrong token gets a 403. Each tab keeps its token in `sessionStorage`.
- **Logs** are one JSON line per event. Tokens and successful polling requests are never logged.

## API

| Method | Path | Body | Returns |
|---|---|---|---|
| POST | `/api/matches` | none | `{matchId, playerId: 1, token}` |
| POST | `/api/matches/:id/join` | none | `{matchId, playerId, token}`, or 409 if full |
| GET | `/api/matches/:id` | none | `PlayerView` for the caller |
| POST | `/api/matches/:id/ships` | `{ships: [{length, row, col, orientation: "H"\|"V"}]}` | `PlayerView` |
| POST | `/api/matches/:id/shots` | `{row, col}` | `{result: "miss"\|"hit"\|"sunk", sunkLength?, winner?}` |
| POST | `/api/matches/:id/leave` | none | 204. Frees the caller's seat |

Coordinates are 0-based. Errors return `{error: "message"}`.

## Rule choices

- Player 1 (the creator) fires first.
- A hit doesn't earn an extra turn.
- Invalid shots don't use the turn: a repeat cell, off the board, out of turn, or before both fleets are placed.
- Ships may touch but not overlap.
- Placement is submitted all at once and is final. You can place ships before your opponent joins.
- Sinking a ship returns `"sunk"` and the ship's length. No unhit cells are revealed.
- Match codes are 6 hex characters and case-insensitive.
- **Leave** frees your seat for anyone with the code. The player who stays keeps their fleet, the game restarts, and there is no forfeit.

## Tests

| File | Covers |
|---|---|
| `game.test.ts` | The engine: fleet validation, turns, invalid shots, sinking, winning, leaving, and hidden enemy ships |
| `api.test.ts` | HTTP: a full match, 403/404/409/400 cases, leave and rejoin, no enemy ships in responses, bad JSON |
| `auth.test.ts` | Tokens: each works only for its own seat and match, and can be revoked |
| `client-logic.test.ts` | Client logic without React: screen choice, cell display, status text, session storage, API calls |
| `boundaries.test.ts` | Import rules between layers, on both client and server |

## Limitations and next steps

- **In memory:** matches are lost on restart and never expire. Next steps: a TTL, then Redis or Postgres.
- **Polling, not push:** a GET every 1.5 s. Server-Sent Events or WebSockets would cut latency and load.
- **Single process:** correctness relies on synchronous handlers. Scaling out needs a shared store, plus a version number per match or routing by match id.
- **Seats:** closing a tab without **Leave** holds the seat, and there's no reconnect and no real authentication.
- **No rate limiting.** The only size limit is Express's 100 kB JSON body limit.
- **No UI tests.** The UI was checked by hand. A buggy client can't break the rules, because the server checks everything.
- **Minimal UX:** no placement preview, no list of sunk ships, no rematch button.

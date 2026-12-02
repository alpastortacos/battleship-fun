# AGENTS.md

Notes for agents working in this repo. Two-player Battleship: Express + TypeScript API, React 19 (Vite) UI, shared TypeScript types and fleet logic. See [README.md](README.md) for the HTTP API table, rule decisions, and known limitations; this file covers where things live and how they connect.

## Commands

```bash
npm run dev        # server on :3001 (tsx watch) + Vite on :5173, which proxies /api to :3001
npm test           # Vitest, runs tests/**/*.test.ts
npm run typecheck  # tsc --noEmit
```

## Shared (`src/shared/`)

Imported by both server and client, so it must stay browser-safe (no Node APIs).

- `types.ts`: the API contract.
  - Constants: `BOARD_SIZE = 10`, `SHIP_LENGTHS = [5, 4, 4, 3, 2]`.
  - Types: `Coord`, `ShipPlacement` (`row`, `col`, `length`, `orientation: 'H' | 'V'`), `Phase`, `Shot`, `ShotResponse`, `JoinResponse`, `PlayerView`.
  - `Phase` goes `waiting_for_opponent` → `placing` → `playing` → `finished`.
  - `PlayerView` is everything one player may see. It never contains the opponent's ship positions.
- `fleet.ts`: ship geometry and validation.
  - `coordKey` gives the `"row,col"` string used as a Set/Map key everywhere.
  - Also: `inBounds`, `shipCells`, `validatePlacements` (bounds and overlap), `validateFleet` (exact ship set plus geometry), and `randomFleet`.
  - The client uses these for instant feedback, and the server runs the same checks as the authority.

## Server (`src/server/`)

- `index.ts`: the entry point. Listens on `PORT` (default 3001).
- `app.ts`: `createApp(store?)` builds the Express app.
  - Routes live under `/api/matches`.
  - Players are authenticated by the `X-Player-Token` header (`authenticate`).
  - Errors map to status codes: `GameError.kind` (`invalid` / `forbidden` / `conflict`) becomes 400 / 403 / 409, and `HttpError` covers 404 and bad tokens.
  - Every request is logged except successful GETs, which are the polling traffic.
- `game.ts`: `Match` is the pure rule engine, with no HTTP code.
  - `phase` is a derived getter, not stored state.
  - Methods: `addPlayer`, `placeShips`, `fire`, `viewFor`. Rule violations throw `GameError`.
  - `viewFor(playerId)` is the only way state leaves the engine.
- `store.ts`: `MatchStore` keeps matches in an in-memory `Map`. Match codes are 6 uppercase hex characters, and lookup is case-insensitive.
- `logger.ts`: logs one JSON line per event. Setting `LOG_SILENT` mutes it; the tests use this.

## Client (`src/client/`)

React 19 with no router and no state library. The client polls the server instead of receiving pushes.

- `main.tsx`: mounts `App` and imports `styles.css`.
- `App.tsx`: holds the `Session` and the latest `PlayerView`.
  - Polls `GET /api/matches/:id` every 1.5 s (`POLL_MS`).
  - Picks the screen: `Lobby` when there's no session, `Placement` while `!view.myShipsPlaced`, and `Game` after that.
- `api.ts`: a `fetch` wrapper (`api.*`) that adds `X-Player-Token`. The session lives in `sessionStorage`, so each tab is its own player.
- `Lobby.tsx`: create a match, or join one by code.
- `Placement.tsx`: click-to-place.
  - The player toggles orientation and clicks a ship's top-left cell.
  - Random and Reset buttons, then the whole fleet is submitted at once.
- `Game.tsx`: shows your board (incoming shots) and the target board (your shots). Clicking a target cell fires, and the page shows turn status and the result of the last shot.
- `Board.tsx`: a reusable 10×10 grid driven by a `cell(row, col)` render callback. `coordName` gives display labels (columns A–J, rows 1–10). Coordinates are 0-based internally.
- `styles.css`: all styling.

## Tests (`tests/`)

- `game.test.ts`: unit tests for the `Match` engine.
- `api.test.ts`: HTTP tests that run supertest against `createApp()`.

## Conventions and gotchas

- In server and shared code, relative imports end in `.js` (ESM under tsx). Client imports leave the extension off (Vite).
- Game rules belong in `Match` and `fleet.ts`, not in routes or UI components. The server is authoritative.
- Any new state sent to clients must go through `viewFor`, and it must not leak the opponent's ship positions.

## Findings

Add dated notes here as you learn non-obvious things about the codebase.

### 2026-12-01: Fixes from `/code-review high src/`

Commit `e98fb25` on branch `fix/review-findings` fixed four bugs:

- **A malformed shot fired at A1** (`src/server/app.ts`, `/shots` route).
  - Cause: the route ran `Number(req.body.row)`, and `Number` turns `null`, `''`, `false` and `[]` into `0`, which passes `inBounds`. A junk request became a real shot at (0,0) and used up the turn.
  - Fix: the route now requires `typeof row/col === 'number'` and otherwise throws `HttpError(400)`. Non-integers and NaN are still rejected by `inBounds`.
  - Rule: never coerce request input with `Number()`; check its type instead.
- **Body-parser errors returned 500** (`src/server/app.ts`, error handler).
  - Cause: only `SyntaxError` was handled, so a body over the 100 kB limit (413) or an unsupported charset (415) fell through to `unhandled_error` and returned 500.
  - Fix: any error that carries a numeric `status` or `statusCode` from 400 to 499 now gets that status and is logged as a `request_rejected` warning. `type === 'entity.parse.failed'` still gets the message "malformed JSON body".
- **Old polls overwrote newer state** (`src/client/App.tsx`).
  - Cause: every GET result went straight to `setView`. A slow poll could undo a fleet submission (sending the player back to Placement), or show the previous match's view after the player left and started a new match.
  - Fix: `seqRef` numbers each request, and only the latest one may update state. `start`, `leave` and `placed` (the response to the fleet submission) bump the number, which discards responses still in flight.
  - Rule: anything that sets `view` from a source other than `refresh` must also bump `seqRef`.
- **The target board unlocked before the turn passed** (`src/client/Game.tsx`).
  - Cause: `fire` cleared `firing` before the refreshed view arrived, so a quick second click got a 403 "not your turn".
  - Fix: `fire` now runs `await onChange()` before clearing `firing`, and `onChange` returns a `Promise`.

`tests/api.test.ts` gained regression tests for the two server fixes: non-numeric shots get a 400 and keep the turn, and malformed JSON gets a 400 while an oversized body gets a 413. The client fixes have no automated tests.

Still open from the same review (smaller issues):
- A sunk ship looks the same as ordinary hits on the target board.
- Polling never stops after a 403 or 404, for example after a server restart.
- `loadSession` crashes the app if the stored session is corrupt.
- Create and Join can be double-clicked.
- An empty `PORT` makes the server bind a random port.
- Tokens are compared with `===`, which is not constant-time.

### 2026-12-01: `npm test` is broken by the project's Vitest config

- Symptom: every test file fails before any test runs, with `TypeError: Cannot read properties of undefined (reading 'config')` pointing at the first `describe`. This happened before the fixes above too.
- The same tests pass (18 of 18) with a minimal stand-in config: `{ root, test: { environment: 'node', include: ['tests/**/*.test.ts'] } }`.
- Adding `@vitejs/plugin-react` to that config still passes, so the plugin isn't the cause.
- The cause is still unknown. Check `vite.config.ts` next, starting with its `defineConfig` import from `vitest/config` and its `server` block.

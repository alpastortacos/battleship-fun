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

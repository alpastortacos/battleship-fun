# Battleship

A two-player Battleship game: an Express + TypeScript API with a React (Vite) UI.

## Running

Requires Node 20 or later.

```bash
npm install
npm run dev      # API on :3001, UI on http://localhost:5173 (Vite proxies /api)
npm test         # Vitest: engine unit tests + HTTP API tests
npm run typecheck
```

**To play:** open http://localhost:5173 in two tabs. In tab A, click **Create match** and copy the 6-character code from the header. In tab B, paste the code and click **Join**. Each tab places its ships (**Random** is the quickest), then the two players take turns clicking the target board.

Each tab keeps its player token in `sessionStorage`, so two tabs in the same browser act as two independent players.

## Architecture

```
src/shared/types.ts   API contract (DTOs) shared by server and client
src/shared/fleet.ts   ship geometry + fleet validation (used by both sides)
src/server/game/      Match class (the whole rule engine; no HTTP, tokens or logging) + in-memory MatchStore
src/server/auth/      SeatRegistry: issues player tokens on join, resolves X-Player-Token to a seat
src/server/logging/   one-line JSON logger and the list of event names (LogEvent)
src/server/api/       Express: app, /api/matches routes, error → status mapping, request logging
src/client/           React UI: Lobby → Placement → Game, polling every 1.5 s
tests/                game.test.ts (engine), api.test.ts (HTTP via supertest)
```

- **The engine is pure.** `Match` holds the state and enforces every rule. It throws `GameError` with a kind (`invalid` / `forbidden` / `conflict`), and the HTTP layer maps those kinds to 400 / 403 / 409. This lets the rules be unit-tested without HTTP.
- **Information hiding:** the only way state leaves the engine is `Match.viewFor(playerId)`. That view holds the player's own ships, the opponent's shots at them, and the results of the player's own shots. It never includes the opponent's ship positions. A shot response reveals only the result for the targeted cell (and the length of a ship it sinks).
- **Identity:** creating or joining a match returns a random UUID token, which the client sends as `X-Player-Token`. Without a valid token for the match, every request gets a 403.

### API

| Method | Path | Body | Returns |
|---|---|---|---|
| POST | `/api/matches` | none | `{matchId, playerId: 1, token}` |
| POST | `/api/matches/:id/join` | none | `{matchId, playerId: 2, token}` (409 if full) |
| GET | `/api/matches/:id` | none | `PlayerView` for the caller |
| POST | `/api/matches/:id/ships` | `{ships: [{length, row, col, orientation: "H"\|"V"}]}` | `PlayerView` |
| POST | `/api/matches/:id/shots` | `{row, col}` | `{result: "miss"\|"hit"\|"sunk", sunkLength?, winner?}` |
| POST | `/api/matches/:id/leave` | none | 204. Frees the caller's seat and cancels their token |

Coordinates are 0-based (`row`, `col`). The UI labels columns A–J and rows 1–10. Errors return `{error: "message"}`.

## Choices for unspecified behavior

- **Player 1 (the creator) fires first.**
- **A hit does not grant an extra turn.** Every valid shot passes the turn, as the brief says.
- **Invalid shots don't use the turn.** These are: firing at a cell already fired at, firing off the board, firing out of turn, and firing before both fleets are placed. Each is rejected with an error and the turn stays the same. The UI also blocks clicks on cells already fired at.
- **Ships may touch** (be adjacent), but they may not overlap.
- **Placement is all-or-nothing and final.** The whole fleet is submitted at once and can't be changed afterwards. Players may place ships before an opponent has joined.
- **A shot that completes a ship returns "sunk"** with that ship's length. This matches the classic "you sank my battleship" rule and reveals no unhit cells.
- **Match codes** are 6 hex characters and case-insensitive.
- **Leaving frees the seat and restarts the game.** When a player clicks **Leave**, their seat opens for anyone with the code, and their token stops working. The player who stays keeps their fleet, but every shot, the turn and any winner are cleared, so the newcomer places a fleet and a fresh game starts. A newcomer who takes seat 1 fires first. There is no forfeit. Closing a tab without clicking Leave still holds the seat.

## Logging

The server writes one JSON line per event to stdout: `match_created`, `player_joined`, `ships_placed`, `shot`, `game_over`, `request_rejected` (a warning, with the reason), `unhandled_error`, and `http_request` (method, path, status, duration). Successful polling GETs are not logged. Tokens are never logged. Tests set `LOG_SILENT=1`.

## Tests

- `tests/game.test.ts` covers the engine: fleet validation (overlap, out of bounds, wrong ship set, placing twice), no shots before placement, turn order, a hit still passing the turn, duplicate and off-board shots not using the turn, sinking, winning and the match ending afterwards, and the player view not exposing opponent ships.
- `tests/api.test.ts` covers HTTP: a full match from create to win, bad tokens (403), an unknown match (404), a third player joining (409), a new player joining after one leaves (the game restarts and the leaver's token gets a 403), an invalid fleet (400), and a check that the GET response holds no undiscovered opponent ship cells.

## Known limitations and next steps

- **In-memory storage.** Matches are lost on restart and never expire, so memory grows without bound. Next steps would be a TTL and cleanup job, then a persistent store such as Redis or Postgres.
- **Polling, not push.** Each client sends a GET every 1.5 s. Server-Sent Events or WebSockets would cut latency and load.
- **Single process.** Correctness relies on Node's single thread, because each request handler runs synchronously against the match. To scale out, state must move to a shared store, and updates need optimistic concurrency (a version number per match) or routing by `matchId` to a single owner.
- **Identity is a bearer token in sessionStorage.** If the tab is closed, the seat is lost (there is no reconnect or rejoin flow), and there is no real authentication.
- **No rate limiting and no input-size limits** beyond Express's default 100 kB JSON body limit.
- **No UI tests.** The UI was checked by hand. The server is the authority, so a buggy client can't break the rules.
- **Minimal UX:** no placement preview on hover, no list of sunk ships, and no rematch button.

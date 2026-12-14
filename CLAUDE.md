# Battleship (Express API + React/Vite UI, TypeScript)

See README.md for the API table and the game-rule decisions. Each of `src/server`, `src/client`, `src/shared` and `tests` has its own CLAUDE.md with rules for that directory.

## Commands
- `npm run dev`: API on :3001, UI on :5173 (Vite proxies `/api`).
- `npm run typecheck`: run it after every change.
- `npm test`: run it from PowerShell or cmd, not Git Bash. Under Git Bash, every file fails with `TypeError: Cannot read properties of undefined (reading 'config')` before any test runs. The tests and `vite.config.ts` are fine.

## Rules
- The server is authoritative. Game rules go in `Match` (`src/server/game/match.ts`) or `src/shared/fleet.ts`, never in routes or UI.
- Never send opponent ship positions to a client.

## Open issues (from the code review, not yet fixed)
- An empty `PORT` makes the server bind a random port.
- Token comparison isn't constant-time.

## Architecture diagrams

### 1. System: two browser tabs, one server
```
 BROWSER TAB (one per player) · src/client          EXPRESS SERVER :3001 · src/server
┌─────────────────────────────────────────┐        ┌──────────────────────────────────────┐
│ app/useMatch.ts      STATE              │        │ api/routes.ts      thin handlers     │
│   session · client · view · error ·     │        │   shape check → caller(req) →        │
│   notice  + polls every 1.5s            │        │   Match → log → respond              │
│      │ state                 ▲          │        │      │ resolve        │ fire/ships/  │
│      ▼                       │ actions  │        │      ▼                ▼ viewFor      │
│ app/screen.ts        DECISIONS          │        │ auth/seats.ts     game/match.ts      │
│   pickScreen(state) → Screen │          │        │ token → playerId  THE RULES          │
│      │ Screen                │          │        │                   game/store.ts      │
│      ▼                       │          │        │                   (in memory)        │
│ app/App.tsx          RENDERING          │        │ logging/logger.ts  JSON lines        │
│      │ props (view, client, callbacks)  │        └──────────────────────────────────────┘
│      ▼                                  │                       ▲
│ views/ Lobby · Placement · Game         │                       │ /api/matches/...
│   + *.logic.ts (pure) + shared/Grid     │    Vite proxy         │ + X-Player-Token
│      │ client.* · api.create/join       │                       │
│      ▼                                  │                       │
│ api/matches.ts → api/http.ts call() ────┼───────────────────────┘
│   matchClient(session) holds the token  │ ◄── PlayerView (yours only) / ShotResponse
└─────────────────────────────────────────┘
          ▲                                                   ▲
          └──── src/shared: types.ts (API contract, TOKEN_HEADER) · fleet.ts (fleet rules) ──┘
```

### 2. Client state loop
```
   ┌──────────── MatchState (only useMatch writes it) ◄────────────┐
   │                                                               │
   ▼                                                               │
 pickScreen(state) ──► App renders one screen ──► player acts in a view
                                                                   │
                                MatchActions: start · leave · refresh · applyView
   ▲
   └── poll every 1.5s: client.getView() → setView, only if its seq is still the newest (seqRef)
       start / leave / applyView bump seqRef, so a poll still in flight can't overwrite them
```

### 3. Which screen shows (`app/screen.ts`)
```
                     first view already has myShipsPlaced (reload mid-game)
               ┌──────────────────────────────────────────────────────┐
               │                                                      ▼
 LOBBY ──start()──► LOADING ──1st view──► PLACEMENT ──applyView──► GAME
 no session         view null             my ships not placed     waiting · playing · over
   ▲                                                                  │
   └──────── Leave, or 403/404 while polling: leave() + set notice ◄──┘   (from any screen)
```

### 4. One shot, click to redrawn board
```
Game view         useMatch              routes + auth                 game/Match
 click B3
 inFlight? → ignore
 │ client.fire(2,1): POST /shots {row,col} + token
 └─────────────────────────────────────►  caller(req): token → playerId (bad → 403)
                                          │ fire(playerId, cell)
                                          └─────────────────────────►  phase? turn? on board? new cell?
                                          ◄───────── ShotResponse ────┘
 ◄────────────── { result: 'hit' } ───────┘
 setMessage("B3: hit!")
 │ await onChange()
 └──────────────► refresh(): seq = ++seqRef
                  │ GET /matches/ID
                  └─────────────────────►  viewFor(playerId)
                  ◄──── PlayerView (no enemy ship positions) ──┘
                  setView(next) if seq is still the newest
 ◄─── new view ───┘
 inFlight off · board re-enabled
```

### 5. Server request path and error mapping
```
request → express.json → requestLogger → route in routes.ts:
                │          (logs on finish,   shape check → caller(req) → Match.* → log → res.json
                │           skips OK GETs)       │              │            │
             bad JSON                       HttpError 400   404 / 403    GameError(kind)
                └──────────────┬─────────────────┴──────────────┴────────────┘
                               ▼
                 errorHandler (api/errors.ts)
   GameError kind: invalid 400 · forbidden 403 · conflict 409
   HttpError: keeps its status · body-parser 4xx: passed through · anything else: 500 + log.error
```

| Route | Token | Calls | Returns |
|---|---|---|---|
| `POST /api/matches` | no | `store.create()`, `addPlayer`, `seats.issue` | 201 `{matchId, playerId: 1, token}` |
| `POST /:id/join` | no | `addPlayer` (409 if full), `seats.issue` | 201 `{matchId, playerId: 2, token}` |
| `GET /:id` | yes | `viewFor(playerId)` | `PlayerView` (polled every 1.5s) |
| `POST /:id/ships` | yes | `placeShips` → `validateFleet` | `PlayerView` |
| `POST /:id/shots` | yes | `fire` | `ShotResponse` (miss/hit/sunk, + `winner`) |
| `POST /:id/leave` | yes | `removePlayer`, `seats.revoke` | 204; seat free, game restarts |

### 6. Match phases (`Match.phase` is a getter, never stored)
```
                                         each non-winning shot: currentTurn → opponent
                                                    ┌──┐
                                                    ▼  │
 WAITING_FOR_OPPONENT ──join──► PLACING ──both placed──► PLAYING ──all sunk──► FINISHED
 players < 2                    someone's ships null     P1 fires first        winner set
 (you may place ships early)
        ▲                                                                           │
        └─── leave (from any phase): seat freed, stayer keeps fleet, shots/turn/winner cleared

 fire checks, in order: phase 409 · turn 403 · off board 400 · repeat cell 400
 on a sink, earlier shots on that ship become 'sunk' (reveals nothing new)
```

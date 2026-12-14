# Battleship (Express API + React/Vite UI, TypeScript)

README.md has the API table and the game-rule choices. `src/server`, `src/client`, `src/shared` and `tests` each have a CLAUDE.md with that folder's rules.

## Commands
- `npm run dev`: API on :3001, UI on :5173 (Vite proxies `/api`).
- `npm run typecheck`: run after every change.
- `npm test`: run from PowerShell or cmd. Under Git Bash every file fails with `TypeError: Cannot read properties of undefined (reading 'config')`. The tests and `vite.config.ts` are fine.

## Rules
- The server is authoritative. Game rules go in `Match` (`src/server/game/match.ts`) or `src/shared/fleet.ts`, never in routes or UI.
- Never send opponent ship positions to a client.

## Open issues (not yet fixed)
- An empty `PORT` makes the server bind a random port.
- Token comparison isn't constant-time.

## Architecture diagrams

### 1. System
```
 Browser tab · src/client                         Express server :3001 · src/server
┌──────────────────────────────────────┐         ┌───────────────────────────────────┐
│ app/useMatch.ts   STATE, polls 1.5s  │         │ api/routes.ts  thin handlers:     │
│      │ state             ▲ actions   │         │   shape → caller(req) → Match →   │
│      ▼                   │           │         │   log → respond                   │
│ app/screen.ts     DECISIONS          │         │      │              │             │
│      │ Screen            │           │         │      ▼              ▼             │
│      ▼                   │           │         │ auth/seats.ts   game/match.ts     │
│ app/App.tsx       RENDERING          │         │ token→playerId  THE RULES         │
│      │ props             │           │         │                 game/store.ts     │
│      ▼                   │           │         │ logging/        (in memory)       │
│ views/ Lobby · Placement · Game      │         └───────────────────────────────────┘
│      │                               │                        ▲
│      ▼                               │  /api/matches/...      │
│ api/matches.ts → http.call() ────────┼──── + X-Player-Token ──┘
│   (matchClient holds the token)      │ ◄── PlayerView (yours only) / ShotResponse
└──────────────────────────────────────┘
        src/shared: types.ts (API contract) · fleet.ts (fleet rules), used by both
```

### 2. Client state loop
```
 MatchState ──► pickScreen ──► App renders ──► player acts in a view
     ▲                                               │
     ├──── MatchActions: start · leave · refresh · applyView
     │
     └──── poll every 1.5s: setView only if its seq is the newest (seqRef)
           start / exitMatch / applyView bump seqRef, so an older poll can't overwrite them
```

### 3. Which screen shows (`app/screen.ts`)
```
                 ┌──── first view already has my ships (reload mid-game) ────┐
                 │                                                           ▼
 LOBBY ──start──► LOADING ──first view──► PLACEMENT ──applyView──────────► GAME
   ▲                                                                         │
   └──── Leave, or a 403/404 while polling (sets notice), from any screen ───┘
```

### 4. One shot
```
 Game view                 useMatch                routes + auth             Match
 click (inFlight ref blocks a double click)
   ── POST /shots + token ─────────────────────────► token → playerId (403)
                                                     ── fire ───────────────► checks rules
   ◄────────────── { result } ──────────────────────◄──── ShotResponse ──────┘
   await onChange() ──────► refresh(): ++seqRef
                            ── GET /matches/ID ────► ── viewFor ────────────►
                            ◄──────── PlayerView (no enemy ships) ───────────┘
                            setView if seq is newest
   ◄──── new view: board re-enabled
```

### 5. Server request path
```
 express.json → requestLogger → route: shape check → caller(req) → Match.* → log → res.json
     │                                   │               │            │
  bad JSON                         HttpError 400     404 / 403    GameError(kind)
     └───────────────────────────────────┴───────┬───────┴────────────┘
                                                  ▼
                                    errorHandler (api/errors.ts)
   GameError: invalid 400 · forbidden 403 · conflict 409    HttpError: its own status
   body-parser 4xx: passed through                          anything else: 500 + log.error
```
Routes: see the API table in README.md.

### 6. Match phases (`Match.phase` is computed, never stored)
```
                                                   each shot that doesn't win: turn → opponent
                                                              ┌──┐
                                                              ▼  │
 WAITING_FOR_OPPONENT ──join──► PLACING ──both placed──► PLAYING ──all sunk──► FINISHED
 fewer than 2 players           a fleet missing          P1 fires first       winner set
      ▲                                                                           │
      └──── leave, from any phase: seat freed, stayer keeps fleet, game restarts ─┘

 fire checks, in order: phase 409 · turn 403 · off board 400 · repeat cell 400
 a sink rewrites earlier shots on that ship to 'sunk' (reveals nothing new)
```

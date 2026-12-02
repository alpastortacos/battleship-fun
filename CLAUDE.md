# Battleship (Express API + React/Vite UI, TypeScript)

See README.md for the API table and the game-rule decisions. Each of `src/server`, `src/client`, `src/shared` and `tests` has its own CLAUDE.md with rules for that directory.

## Commands
- `npm run dev`: API on :3001, UI on :5173 (Vite proxies `/api`).
- `npm run typecheck`: run it after every change.
- `npm test` is currently broken. Every file fails with `TypeError: Cannot read properties of undefined (reading 'config')` under `vite.config.ts`.
  - Until it's fixed, run the tests with a minimal config instead: `{ root, test: { environment: 'node', include: ['tests/**/*.test.ts'] } }`.
  - `@vitejs/plugin-react` isn't the cause. Suspect the `vitest/config` import or the `server` block.

## Rules
- The server is authoritative. Game rules go in `Match` (`src/server/game.ts`) or `src/shared/fleet.ts`, never in routes or UI.
- Never send opponent ship positions to a client.

## Open issues (from the code review, not yet fixed)
- A sunk ship looks the same as ordinary hits on the target board.
- Polling doesn't stop after a 403 or 404.
- `loadSession` crashes the app on corrupt JSON.
- Create and Join can be double-clicked.
- An empty `PORT` makes the server bind a random port.
- Token comparison isn't constant-time.

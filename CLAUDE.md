# Battleship (Express API + React/Vite UI, TypeScript)

See README.md for the API table and the game-rule decisions. Each of `src/server`, `src/client`, `src/shared` and `tests` has its own CLAUDE.md with rules for that directory.

## Commands
- `npm run dev`: API on :3001, UI on :5173 (Vite proxies `/api`).
- `npm run typecheck`: run it after every change.
- `npm test`: run it from PowerShell or cmd, not Git Bash. Under Git Bash, every file fails with `TypeError: Cannot read properties of undefined (reading 'config')` before any test runs. The tests and `vite.config.ts` are fine.

## Rules
- The server is authoritative. Game rules go in `Match` (`src/server/game.ts`) or `src/shared/fleet.ts`, never in routes or UI.
- Never send opponent ship positions to a client.

## Open issues (from the code review, not yet fixed)
- An empty `PORT` makes the server bind a random port.
- Token comparison isn't constant-time.

# Test rules

| File | Tests | Notes |
|---|---|---|
| `game.test.ts` | `Match` directly | By `PlayerId`, no tokens. |
| `auth.test.ts` | `SeatRegistry` | |
| `api.test.ts` | HTTP, via supertest against `createApp()` | Reuse `setupMatch`, `P1_FLEET`, `P2_FLEET`. |
| `client-logic.test.ts` | Client code without React, in node: `views/*/*.logic.ts`, `shared/grid/coords.ts`, `app/screen.ts`, `session/session.ts`, `matchClient` | `fetch` is stubbed. `sessionStorage` is a Map-backed stub. There are no React or DOM tests. |
| `boundaries.test.ts` | The import rules in `src/client/CLAUDE.md` and `src/server/CLAUDE.md` (`SERVER_LAYERS`) | When adding or renaming a folder, update its expected imports or `SERVER_LAYERS`. When adding a rule, add a case to the "flags each kind" test. |

- Every bug fix to the server or to the client's non-React code gets a regression test.
- Run `npm test` from PowerShell or cmd. It fails under Git Bash (see root CLAUDE.md).

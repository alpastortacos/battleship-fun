# Test rules

- `game.test.ts` tests `Match` directly. `api.test.ts` runs supertest against `createApp()`; reuse its `setupMatch`, `P1_FLEET` and `P2_FLEET` helpers.
- `client-logic.test.ts` tests the client's non-React code in node: `views/*/*.logic.ts`, `ui/board/cells.ts`, `app/screen.ts`, `session/session.ts`, and `matchClient` (with `fetch` stubbed). It uses a Map-backed `sessionStorage` stub. The client has no React or DOM tests.
- `boundaries.test.ts` scans `src/client` and enforces the import rules in `src/client/CLAUDE.md`. If you rename a folder, update its expected-imports list. If you add a rule, add a case to the "flags each kind" test.
- Add a regression test for every bug fix that touches the server or the client's non-React code.
- Run `npm test` from PowerShell or cmd. It fails under Git Bash; see the root CLAUDE.md.

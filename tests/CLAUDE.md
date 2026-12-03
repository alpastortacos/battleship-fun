# Test rules

- `game.test.ts` tests `Match` directly. `api.test.ts` runs supertest against `createApp()`; reuse its `setupMatch`, `P1_FLEET` and `P2_FLEET` helpers.
- `client-logic.test.ts` tests the client's `views/*/*.logic.ts`, `components/coords.ts` and `api/session.ts` in node, with a Map-backed `sessionStorage` stub. The client has no React or DOM tests.
- `boundaries.test.ts` scans `src/client` and fails if a `*.logic` file is imported from outside its own view folder. If you rename a view, update its expected list.
- Add a regression test for every bug fix that touches the server or client logic (`*.logic.ts`, `components/coords.ts`).
- Run `npm test` from PowerShell or cmd. It fails under Git Bash; see the root CLAUDE.md.

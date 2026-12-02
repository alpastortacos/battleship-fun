# Test rules

- `game.test.ts` tests `Match` directly. `api.test.ts` runs supertest against `createApp()`; reuse its `setupMatch`, `P1_FLEET` and `P2_FLEET` helpers.
- Add a regression test for every server-side bug fix. The client has no test harness.
- `npm test` is currently broken. See the root CLAUDE.md for a workaround.

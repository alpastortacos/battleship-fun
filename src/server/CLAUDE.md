# Server rules

- Relative imports end in `.js` (ESM under tsx).
- For game-rule violations, throw `GameError(kind)` in `game.ts`. `app.ts` maps `invalid`, `forbidden` and `conflict` to 400, 403 and 409.
- Use `HttpError` only for HTTP-level problems: a 404, a bad token, or a request body with the wrong shape.
- All state that leaves the engine goes through `Match.viewFor(playerId)`. Add any new field the client should see there.
- When a shot sinks a ship, `fire` rewrites every earlier shot on that ship to `'sunk'`, so the client can draw the whole ship. Don't reveal any cell the shooter hasn't hit.
- Check the type of request input instead of converting it. `Number(null)` is 0, which once turned junk requests into shots at A1.
- The error handler passes body-parser 4xx errors (`err.status`) through unchanged. Don't add special cases for `SyntaxError`.
- Log with `log.info`, `log.warn` or `log.error` (`event`, `fields`). Never log tokens.
- Matches live in the in-memory `MatchStore`. Correctness relies on handlers working on a match synchronously, so never `await` between reading and changing it.

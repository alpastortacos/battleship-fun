# Server rules

Layout:
- `entities/`: server-side data shapes and error classes, no logic.
  - `match.ts`: `Ship`, `PlayerState`, `MatchState`.
  - `errors.ts`: `GameError`, `HttpError`.
  - `log.ts`: `LogLevel`, `LogFields`, `LogEntry`.
  - `auth.ts`: `PlayerToken`, `TOKEN_HEADER`.
- `game/`: the rules. `match.ts` is the `Match` class (it implements `MatchState`), and `store.ts` is the `MatchStore`.
- `auth/session.ts`: `joinMatch` issues player tokens, `authenticate` checks them.
- `logging/`: `logger.ts` and the `requestLog.ts` middleware.
- `api/`: the localhost HTTP API. `app.ts` wires it together, `routes.ts` has the handlers, `errorHandler.ts` turns errors into responses.

- Relative imports end in `.js` (ESM under tsx).
- New types and error classes go in `entities/`, and the logic that uses them goes in its folder. `entities/` imports only from `shared/` and other entities.
- `game/` must not import from `api/` or Express, so the engine stays HTTP-free and unit-testable.
- Routes stay thin: authenticate, call `Match`, log, respond. A new route goes in `api/routes.ts` and resolves its caller via `authenticate`.
- For game-rule violations, throw `GameError(kind)` in `game/match.ts`. `api/errorHandler.ts` maps `invalid`, `forbidden` and `conflict` to 400, 403 and 409.
- Use `HttpError` only for HTTP-level problems: a 404, a bad token, or a request body with the wrong shape.
- All state that leaves the engine goes through `Match.viewFor(playerId)`. Add any new field the client should see there.
- When a shot sinks a ship, `fire` rewrites every earlier shot on that ship to `'sunk'`. Don't reveal any cell the shooter hasn't hit.
- Check the type of request input instead of converting it. `Number(null)` is 0, which once turned junk requests into shots at A1.
- The error handler passes body-parser 4xx errors (`err.status`) through unchanged. Don't add special cases for `SyntaxError`.
- Log with `log.info`, `log.warn` or `log.error` (`event`, `fields`). Never log tokens.
- In middleware, read `req.path` before calling `next()`. Mounted routers rewrite it while they run.
- Matches live in the in-memory `MatchStore`. Correctness relies on handlers working on a match synchronously, so never `await` between reading and changing it.

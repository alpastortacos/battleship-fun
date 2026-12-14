# Server rules

Four layers. Each concept lives in one folder. `tests/boundaries.test.ts` enforces the import column.

| Layer | Owns | May import |
|---|---|---|
| `game/` | The rules. `match.ts` (`Match`), `state.ts` (`Ship`, `PlayerState`, `MatchState`), `errors.ts` (`GameError`), `store.ts` (`MatchStore`). Players are only `PlayerId`s. | `shared/`, `node:*` |
| `auth/` | Who is calling. `seats.ts`: `PlayerToken` and `SeatRegistry` (`issue`, `resolve`, `revoke`). | `shared/`, `node:*` |
| `logging/` | Output. `logger.ts`: `log` and `LogEvent`, the list of every event name. | `shared/` |
| `api/` | HTTP, the only Express code. `app.ts` wires it, `routes.ts` has the handlers, `errors.ts` has `HttpError` and `errorHandler`, `requestLog.ts` has the middleware. | everything above, plus `express` |

`index.ts` only starts the app (`api/`) and logs (`logging/`). Add any new top-level folder to `SERVER_LAYERS` in the boundary test first.

## Where things go
- **Game rule:** `game/match.ts`. Throw `GameError(kind)`. `api/errors.ts` maps `invalid`, `forbidden` and `conflict` to 400, 403 and 409.
- **Request-shape check** (types, required fields): in the route, as `HttpError(400)`. Check types, never convert: `Number(null)` is 0, which would fire at A1.
- **Tokens:** only in `auth/seats.ts`. The route turns a failed `seats.resolve` into a 403. The engine never sees tokens.
- **Logging:** routes log domain events, and `api/` middleware logs requests and errors. Add a new event name to `LogEvent` first. Never log a `PlayerToken`.
- **New route:** in `api/routes.ts`. Resolve the caller with `caller(req)`. Keep it thin: check the shape, resolve the caller, call `Match`, log, respond.
- **API types and constants** (including `TOKEN_HEADER`): in `shared/types.ts`, not here.

## Invariants
- Relative imports end in `.js` (ESM under tsx).
- State leaves the engine only through `Match.viewFor(playerId)`. Add new client-visible fields there.
- A sinking shot rewrites earlier shots on that ship to `'sunk'`. Never reveal a cell the shooter hasn't hit.
- `errorHandler` passes body-parser 4xx errors (`err.status`) through unchanged. No special case for `SyntaxError`.
- In middleware, read `req.path` before `next()`: mounted routers rewrite it.
- `MatchStore` and `SeatRegistry` are in memory, and `createApp()` makes fresh ones (tests rely on this). Handlers work on a match synchronously: never `await` between reading a match and changing it.

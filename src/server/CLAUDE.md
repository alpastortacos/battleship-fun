# Server rules

Four layers. Each concept lives in exactly one folder. `tests/boundaries.test.ts` enforces the import column.

| Layer | Owns | May import |
|---|---|---|
| `game/` | The rules. `match.ts` (`Match`), `state.ts` (`Ship`, `PlayerState`, `MatchState`), `errors.ts` (`GameError`), `store.ts` (`MatchStore`). Players are only `PlayerId`s. | `shared/`, `node:*` |
| `auth/` | Who is calling. `seats.ts`: the `PlayerToken` type and `SeatRegistry` (`issue`, `resolve`). | `shared/`, `node:*` |
| `logging/` | Output. `logger.ts`: `log` and the `LogEvent` list of every event name. | `shared/` |
| `api/` | HTTP, and the only place that uses Express. `app.ts` wires it, `routes.ts` has the handlers, `errors.ts` has `HttpError` and `errorHandler`, `requestLog.ts` has the middleware. | everything above, plus `express` |

`index.ts` only starts the app (`api/`) and logs (`logging/`). A new top-level folder must be added to `SERVER_LAYERS` in the boundary test first.

## Where things go
- **A game rule** goes in `game/match.ts`. Throw `GameError(kind)`; `api/errors.ts` maps `invalid`, `forbidden` and `conflict` to 400, 403 and 409.
- **A request-shape check** (types, required fields) goes in the route, as an `HttpError(400)`. Check types instead of converting: `Number(null)` is 0, which once turned junk requests into shots at A1.
- **Token handling** goes in `auth/seats.ts`. The route turns a failed `seats.resolve` into a 403. The engine never sees tokens.
- **Logging:** routes log domain events, and `api/` middleware logs requests and errors. A new event name must be added to `LogEvent` first. Never log a `PlayerToken`.
- **A new route** goes in `api/routes.ts` and resolves its caller with `caller(req)`. Routes stay thin: check the shape, resolve the caller, call `Match`, log, respond.
- **API contract types and constants** (including `TOKEN_HEADER`) go in `shared/types.ts`, not here.

## Invariants
- Relative imports end in `.js` (ESM under tsx).
- All state that leaves the engine goes through `Match.viewFor(playerId)`. Add any new client-visible field there.
- When a shot sinks a ship, `fire` rewrites every earlier shot on that ship to `'sunk'`. Don't reveal any cell the shooter hasn't hit.
- The error handler passes body-parser 4xx errors (`err.status`) through unchanged. Don't add special cases for `SyntaxError`.
- In middleware, read `req.path` before calling `next()`. Mounted routers rewrite it while they run.
- `MatchStore` and `SeatRegistry` are in memory, and `createApp()` makes fresh ones (tests rely on that). Correctness relies on handlers working on a match synchronously, so never `await` between reading and changing it.

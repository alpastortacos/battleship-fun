# Client rules

Layout:
- `api/`: HTTP and session storage.
- `hooks/`: stateful React logic (`useMatch`).
- `components/`: shared UI. `Board.tsx`, and `coords.ts` (`coordName`, `CellDisplay`).
- `views/<name>/`: one folder per game phase (`lobby`, `placement`, `game`). Each holds the screen `<Name>.tsx` and its pure logic `<name>.logic.ts`.
- `App.tsx`: picks the view.

- Imports have no `.js` extension (Vite).
- A view's logic goes in its own `<name>.logic.ts`, next to the screen. Only files in that view's folder may import it. `tests/boundaries.test.ts` fails otherwise. Logic that more than one view needs goes in `components/`; don't import another view's `.logic.ts`.
- `*.logic.ts` and `components/coords.ts` must not import React or touch the DOM, so they stay testable in `tests/client-logic.test.ts`. Put any computation (text, counts, cell display, derived state) there, not inside a component.
- Screens stay thin: they read the view, call their `.logic.ts` and `api/`, and render.
- All HTTP goes through `api/matches.ts`, which uses `call` in `api/http.ts`. `call` adds `X-Player-Token` and throws `ApiError` with the HTTP status.
- `hooks/useMatch.ts` owns `session` and `view`, and it is the only place they are set.
  - Every write to `view` outside `refresh` must bump `seqRef` first (see `start`, `leave` and `applyView`). Otherwise an older poll still in flight will overwrite it.
  - A 403 or 404 while polling means the match is gone: `useMatch` leaves it and sets `notice`, which the Lobby shows.
- Keep controls disabled until the server has confirmed.
  - After a change, `await` the refresh before re-enabling them (see `fire` in `views/game/Game.tsx`).
  - Guard against double submits with a ref, not only state (see `views/lobby/Lobby.tsx`).
- Validate with `shared/fleet.ts`. Don't re-implement game rules here.
- Coordinates are 0-based. Use `coordName` from `components/coords.ts` for the A–J and 1–10 labels.

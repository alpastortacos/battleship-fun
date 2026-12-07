# Client rules

Layout:
- `app/`: the shell. `App.tsx` renders the header and the current screen, `screen.ts` (`pickScreen`) decides which one, and `useMatch.ts` owns all match state.
- `views/<name>/`: one folder per screen (`lobby`, `placement`, `game`): `<Name>.tsx`, its pure logic `<name>.logic.ts`, and its styles `<name>.css`.
- `ui/`: shared building blocks. `ui/board/` has `Board.tsx`, `cells.ts` (`coordName`, `CellDisplay`) and `board.css` (the cell color vars).
- `api/`: HTTP. `http.ts` has `call`/`ApiError`; `matches.ts` has `api` (create/join) and `matchClient(session)`.
- `session/session.ts`: the `Session` type and its `sessionStorage` persistence.
- `styles/base.css`: app-wide base styles, imported once by `main.tsx`.

Import rules, enforced by `tests/boundaries.test.ts`:
- A view's `.logic.ts` is imported only from its own folder.
- A view never imports another view. Only `app/` imports views.
- `ui/`, `api/` and `session/` import neither `views/` nor `app/`.
- Code that more than one view needs goes in `ui/` (or `shared/` if it's a game fact).

Rules:
- Imports have no `.js` extension (Vite). Don't give a `.ts` file and a `.tsx` file in the same folder names that differ only in case: Windows treats them as the same file.
- `.logic.ts`, `cells.ts` and `screen.ts` must not import React or touch the DOM, so they stay testable in `tests/client-logic.test.ts`. Put any computation (text, counts, cell display, derived state) there, not inside a component.
- Screens stay thin: they read the view, call their `.logic.ts` and the `MatchClient` they're given, and render. Views never see the session or token; `useMatch` builds the `client` from the session.
- View CSS goes next to the view. Cell-state colors come only from the `--cell-*` vars in `ui/board/board.css`.
- `app/useMatch.ts` owns `session` and `view`, and it is the only place they are set.
  - Every write to `view` outside `refresh` must bump `seqRef` first (see `start`, `leave` and `applyView`). Otherwise an older poll still in flight will overwrite it.
  - A 403 or 404 while polling means the match is gone: `useMatch` leaves it and sets `notice`, which the Lobby shows.
- Keep controls disabled until the server has confirmed.
  - After a change, `await` the refresh before re-enabling them (see `fire` in `views/game/Game.tsx`).
  - Guard against double submits with a ref, not only state (see `views/lobby/Lobby.tsx`).
- Validate with `shared/fleet.ts`. Don't re-implement game rules here.
- Coordinates are 0-based. Use `coordName` from `ui/board/cells.ts` for the A–J and 1–10 labels.

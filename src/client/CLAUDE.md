# Client rules

Layout:
- `app/`: the shell. Each file has one job:

  | File | Job | Doesn't |
  |---|---|---|
  | `useMatch.ts` | **State.** Owns `MatchState` (session, client, view, error, notice) and polling. Returns `{ state, actions }`; `MatchActions` are the only ways to change it. | decide what to show, or render |
  | `screen.ts` | **Decisions.** Pure functions from `MatchState`: `pickScreen` returns a `Screen` union carrying that screen's data, and `connectionWarning` decides the banner. | touch React, the network or storage |
  | `App.tsx` | **Rendering.** The page layout, plus a `switch` on `screen.kind`. | hold state or contain other conditions |
  | `SessionBar.tsx` | The header's match / player / Leave bar. | anything else |

  New state or actions go in `useMatch`. A new "what to show" rule goes in `screen.ts`, with a test, never inline in JSX.
- `views/<name>/`: one folder per screen (`lobby`, `placement`, `game`). A view owns everything that means something on that screen: `<Name>.tsx`, its pure logic `<name>.logic.ts`, its styles `<name>.css`, and any view-only components (e.g. `views/game/Legend.tsx`).
- `shared/grid/`: the one piece two views share. `Grid.tsx` is a bare 10x10 grid (labels, layout, clicks), `coords.ts` has `coordName` and `CellDisplay`, and `grid.css` has the layout only. It knows nothing about ships or shots.
- `api/`: HTTP. `http.ts` has `call`/`ApiError`; `matches.ts` has `api` (create/join) and `matchClient(session)`.
- `session/session.ts`: the `Session` type and its `sessionStorage` persistence.
- `styles/base.css`: app-wide base styles and the `--cell-*` color palette, imported once by `main.tsx`.

`src/client/shared/` (UI shared by views) is not `src/shared/` (game types and rules shared with the server).

Import rules, enforced by `tests/boundaries.test.ts`:
- A view's `.logic.ts` is imported only from its own folder.
- A view never imports another view. Only `app/` imports views.
- `shared/`, `api/` and `session/` import neither `views/` nor `app/`. `shared/` doesn't import `api/` or `session/` either.
- Something only one view uses lives in that view. Move it to `shared/` only when a second view needs it, and only the part that carries no game meaning.

Rules:
- Imports have no `.js` extension (Vite). Don't give a `.ts` file and a `.tsx` file in the same folder names that differ only in case: Windows treats them as the same file.
- `.logic.ts`, `coords.ts` and `screen.ts` must not import React or touch the DOM, so they stay testable in `tests/client-logic.test.ts`. Put any computation (text, counts, cell display, derived state) there, not inside a component.
- Screens stay thin: they read the view, call their `.logic.ts` and the `MatchClient` they're given, and render. Views never see the session or token; `useMatch` builds the `client` from the session.
- A view decides what its cells mean and how they look. Its `.logic.ts` returns a `CellDisplay` (`placementCell`, `ownCell`, `targetCell`), and its `.css` colors those classes using only the `--cell-*` vars from `styles/base.css`.
- `app/useMatch.ts` is the only place `session` and `view` are set.
  - Every write to `view` outside `refresh` must bump `seqRef` first (see `start`, `leave` and `applyView`). Otherwise an older poll still in flight will overwrite it.
  - A 403 or 404 while polling means the match is gone: `useMatch` leaves it and sets `notice`, which the Lobby shows.
- Keep controls disabled until the server has confirmed.
  - After a change, `await` the refresh before re-enabling them (see `fire` in `views/game/Game.tsx`).
  - Guard against double submits with a ref, not only state (see `views/lobby/Lobby.tsx`).
- Validate with `src/shared/fleet.ts`. Don't re-implement game rules here.
- Coordinates are 0-based. Use `coordName` from `shared/grid/coords.ts` for the A–J and 1–10 labels.

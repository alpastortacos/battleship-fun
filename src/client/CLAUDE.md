# Client rules

## Layout
`app/` is the shell. Each file has one job:

| File | Job | Never |
|---|---|---|
| `useMatch.ts` | **State.** Owns `MatchState` (session, client, view, error, notice) and polling. Returns `{ state, actions }`. Only `MatchActions` change state. | decides what to show, or renders |
| `screen.ts` | **Decisions.** Pure functions: `pickScreen` returns a `Screen` union carrying that screen's data. `connectionWarning` decides the banner. | touches React, the network or storage |
| `App.tsx` | **Rendering.** The page layout, plus a `switch` on `screen.kind`. | holds state or other conditions |
| `SessionBar.tsx` | The header's match / player / Leave bar. | does anything else |

New state or actions go in `useMatch`. A new "what to show" rule goes in `screen.ts`, with a test, never inline in JSX.

| Folder | Holds |
|---|---|
| `views/<name>/` | One screen (`lobby`, `placement`, `game`): `<Name>.tsx`, its pure `<name>.logic.ts`, its `<name>.css`, and view-only components (e.g. `game/Legend.tsx`). |
| `shared/grid/` | The only UI two views share. `Grid.tsx` is a bare 10x10 grid (labels, layout, clicks). `coords.ts` has `coordName` and `CellDisplay`. `grid.css` is layout only. No ships or shots. |
| `api/` | `http.ts`: `call`, `ApiError`. `matches.ts`: `api` (create, join) and `matchClient(session)` (getView, placeShips, fire, leave). |
| `session/session.ts` | The `Session` type and its `sessionStorage` persistence. |
| `styles/base.css` | Base styles and the `--cell-*` palette, imported once by `main.tsx`. |

`src/client/shared/` (UI shared by views) is not `src/shared/` (types and rules shared with the server).

## Import rules (enforced by `tests/boundaries.test.ts`)
- A view's `.logic.ts` is imported only from its own folder.
- Views never import other views. Only `app/` imports views.
- `shared/`, `api/` and `session/` never import `views/` or `app/`. `shared/` also never imports `api/` or `session/`.
- Code one view uses lives in that view. Move it to `shared/` only when a second view needs it, and only the part with no game meaning.

## Rules
- **Files:** imports have no `.js` extension (Vite). A `.ts` and a `.tsx` in the same folder must not have names that differ only in case, because Windows sees them as the same file.
- **Pure logic:** `.logic.ts`, `coords.ts` and `screen.ts` never import React or touch the DOM, so `tests/client-logic.test.ts` can test them. All computation (text, counts, cell display, derived state) goes there, not in components.
- **Thin views:** a view reads its view data, calls its `.logic.ts` and the `MatchClient` it was given, and renders. Views never see the session or token. `useMatch` builds `client` from the session.
- **Cells:** a view decides what its cells mean. Its `.logic.ts` returns a `CellDisplay` (`placementCell`, `ownCell`, `targetCell`). Its `.css` colors those classes with only the `--cell-*` vars.
- **State:** only `app/useMatch.ts` sets `session` and `view`.
  - Every write to `view` outside `refresh` bumps `seqRef` first (see `start`, `exitMatch`, `applyView`). Otherwise an older poll still in flight overwrites it.
  - `leave()` (the Leave button) calls `client.leave()` without waiting, then `exitMatch()`.
  - A 403 or 404 while polling means the match is gone. Call only `exitMatch()` (no server call) and set `notice`, which the Lobby shows.
- **Controls:** keep them disabled until the server confirms.
  - After a change, `await` the refresh before re-enabling (see `fire` in `views/game/Game.tsx`).
  - Block double submits with a ref, not only state (see `Lobby.tsx`, `Game.tsx`, `Placement.tsx`).
- **Game rules:** validate with `src/shared/fleet.ts`. Never re-implement rules here.
- **Coordinates** are 0-based. Use `coordName` from `shared/grid/coords.ts` for the A–J and 1–10 labels.

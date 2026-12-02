# Client rules

- Imports have no `.js` extension (Vite).
- All HTTP goes through `api.ts`, which adds `X-Player-Token`. The session is stored per tab in `sessionStorage`.
- `App.tsx` picks the screen: Lobby when there's no session, Placement while `!view.myShipsPlaced`, then Game.
- Every write to `view` outside `refresh` must bump `seqRef` first (see `start`, `leave`, `placed`). Otherwise an older poll still in flight will overwrite it.
- Keep controls disabled until the server has confirmed. After a change, `await` the refresh before re-enabling them (see `fire` in `Game.tsx`).
- Validate on the client with `shared/fleet.ts`. Don't re-implement game rules here.
- Coordinates are 0-based. Use `coordName` from `Board.tsx` for the A–J and 1–10 labels.

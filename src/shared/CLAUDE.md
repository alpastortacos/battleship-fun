# Shared rules

- Both the server and the browser import this code, so use no Node APIs. Relative imports end in `.js`.
- `types.ts` defines the API, including `TOKEN_HEADER`, which both sides import. If you change it, update the server (`viewFor` and the routes) and the client (`src/client/api/matches.ts`) together.
- Use `coordKey` (`"row,col"`) whenever a coordinate is used as a key.

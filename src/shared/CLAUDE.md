# Shared rules

- The server and the browser both import this code: no Node APIs. Relative imports end in `.js`.
- `types.ts` is the API contract, including `TOKEN_HEADER`. When it changes, update the server (`viewFor`, routes) and the client (`src/client/api/matches.ts`) together.
- Use `coordKey` (`"row,col"`) whenever a coordinate is a key.

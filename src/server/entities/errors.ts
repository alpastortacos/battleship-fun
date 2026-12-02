// Error types thrown by the server. api/errorHandler.ts maps them to HTTP responses.

/** Game-rule violation categories; mapped to 400 / 403 / 409. */
export type GameErrorKind = 'invalid' | 'forbidden' | 'conflict';

/** A move the rules don't allow. Thrown by the engine, which knows nothing about HTTP. */
export class GameError extends Error {
  constructor(public kind: GameErrorKind, message: string) {
    super(message);
  }
}

/** An HTTP-level failure (404, bad token, malformed input), as opposed to a game-rule violation. */
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

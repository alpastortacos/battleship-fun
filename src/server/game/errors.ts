// Rule violations thrown by the engine. api/errors.ts maps each kind to an HTTP status.

/** Game-rule violation categories; mapped to 400 / 403 / 409. */
export type GameErrorKind = 'invalid' | 'forbidden' | 'conflict';

/** A move the rules don't allow. The engine knows nothing about HTTP. */
export class GameError extends Error {
  constructor(public kind: GameErrorKind, message: string) {
    super(message);
  }
}

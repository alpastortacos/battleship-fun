// Session/auth shapes. Issuing and checking tokens is auth/session.ts's job.

/** Secret bearer token for one seat in one match (a random UUID). Never log it. */
export type PlayerToken = string;

/** The request header that carries the PlayerToken. */
export const TOKEN_HEADER = 'X-Player-Token';

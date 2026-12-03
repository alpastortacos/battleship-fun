import type { PlayerId } from '../../shared/types';

/** The player's seat in a match. Stored per tab (sessionStorage) so two tabs can act as two players. */
export interface Session {
  matchId: string;
  playerId: PlayerId;
  token: string;
}

const SESSION_KEY = 'battleship-session';

const isSession = (v: unknown): v is Session =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as Session).matchId === 'string' &&
  typeof (v as Session).token === 'string' &&
  ((v as Session).playerId === 1 || (v as Session).playerId === 2);

/** Returns the stored session, or null (clearing the entry) if it is missing or unreadable. */
export const loadSession = (): Session | null => {
  const raw = sessionStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (isSession(parsed)) return parsed;
  } catch {
    // fall through: corrupt JSON
  }
  clearSession();
  return null;
};
export const saveSession = (s: Session) => sessionStorage.setItem(SESSION_KEY, JSON.stringify(s));
export const clearSession = () => sessionStorage.removeItem(SESSION_KEY);

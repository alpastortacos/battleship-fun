import type { JoinResponse, PlayerView, ShipPlacement, ShotResponse } from '../shared/types';

/** Stored per tab (sessionStorage) so two tabs can act as two players. */
export interface Session {
  matchId: string;
  playerId: number;
  token: string;
}

const SESSION_KEY = 'battleship-session';

export const loadSession = (): Session | null => {
  const raw = sessionStorage.getItem(SESSION_KEY);
  return raw ? (JSON.parse(raw) as Session) : null;
};
export const saveSession = (s: Session) => sessionStorage.setItem(SESSION_KEY, JSON.stringify(s));
export const clearSession = () => sessionStorage.removeItem(SESSION_KEY);

async function call<T>(method: string, path: string, token?: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'X-Player-Token': token } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `request failed (${res.status})`);
  return data as T;
}

export const api = {
  createMatch: () => call<JoinResponse>('POST', '/matches'),
  joinMatch: (matchId: string) =>
    call<JoinResponse>('POST', `/matches/${encodeURIComponent(matchId.trim())}/join`),
  getView: (s: Session) => call<PlayerView>('GET', `/matches/${s.matchId}`, s.token),
  placeShips: (s: Session, ships: ShipPlacement[]) =>
    call<PlayerView>('POST', `/matches/${s.matchId}/ships`, s.token, { ships }),
  fire: (s: Session, row: number, col: number) =>
    call<ShotResponse>('POST', `/matches/${s.matchId}/shots`, s.token, { row, col }),
};

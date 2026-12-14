import type { JoinResponse, PlayerView, ShipPlacement, ShotResponse } from '../../shared/types';
import type { Session } from '../session/session';
import { call } from './http';

/** Routes that need no seat yet: they hand one out. */
export const api = {
  createMatch: () => call<JoinResponse>('POST', '/matches'),
  joinMatch: (matchId: string) =>
    call<JoinResponse>('POST', `/matches/${encodeURIComponent(matchId.trim())}/join`),
};

/** The routes for one seat, with its match id and token bound in. Views get this, never the token. */
export interface MatchClient {
  getView(): Promise<PlayerView>;
  placeShips(ships: ShipPlacement[]): Promise<PlayerView>;
  fire(row: number, col: number): Promise<ShotResponse>;
  /** Frees this seat on the server so someone else can join. */
  leave(): Promise<void>;
}

export function matchClient(s: Session): MatchClient {
  const url = `/matches/${encodeURIComponent(s.matchId)}`;
  return {
    getView: () => call<PlayerView>('GET', url, s.token),
    placeShips: (ships) => call<PlayerView>('POST', `${url}/ships`, s.token, { ships }),
    fire: (row, col) => call<ShotResponse>('POST', `${url}/shots`, s.token, { row, col }),
    leave: () => call<void>('POST', `${url}/leave`, s.token),
  };
}

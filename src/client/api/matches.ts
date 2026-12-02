import type { JoinResponse, PlayerView, ShipPlacement, ShotResponse } from '../../shared/types';
import { call } from './http';
import type { Session } from './session';

/** One function per server route. */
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

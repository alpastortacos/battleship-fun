import type { PlayerView } from '../../shared/types';
import type { Session } from '../session/session';

export type Screen = 'lobby' | 'loading' | 'placement' | 'game';

/** Which screen to show: the lobby without a seat, placement until our fleet is in, then the game. */
export function pickScreen(session: Session | null, view: PlayerView | null): Screen {
  if (!session) return 'lobby';
  if (!view) return 'loading';
  return view.myShipsPlaced ? 'game' : 'placement';
}

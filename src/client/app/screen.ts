// DECISIONS: pure functions from MatchState to what the page shows. No React, network or
// storage, so every rule here is unit-tested. App.tsx renders the result.

import type { PlayerView } from '../../shared/types';
import type { MatchClient } from '../api/matches';
import type { MatchState } from './useMatch';

/** The screen to show, carrying exactly the data that screen needs. */
export type Screen =
  | { kind: 'lobby'; notice: string | null }
  | { kind: 'loading'; error: string | null }
  | { kind: 'placement'; client: MatchClient; view: PlayerView }
  | { kind: 'game'; client: MatchClient; view: PlayerView };

/** The lobby without a seat, loading until the first view, placement until our fleet is in, then the game. */
export function pickScreen({ session, client, view, error, notice }: MatchState): Screen {
  if (!session || !client) return { kind: 'lobby', notice };
  if (!view) return { kind: 'loading', error };
  return { kind: view.myShipsPlaced ? 'game' : 'placement', client, view };
}

/** A banner over a screen that is still showing: polling failed, but we have a view to show. */
export function connectionWarning({ session, view, error }: MatchState): string | null {
  return session && view && error ? `Connection problem: ${error}` : null;
}

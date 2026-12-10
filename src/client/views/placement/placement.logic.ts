import { SHIP_LENGTHS, type PlayerView, type ShipPlacement } from '../../../shared/types';
import type { CellDisplay } from '../../shared/grid/coords';

/** A cell on the placement grid: a ship (styled in placement.css) or water. */
export const placementCell = (shipHere: boolean): CellDisplay => ({ className: shipHere ? 'ship' : '' });

/** Ship lengths still to place, in SHIP_LENGTHS order; the first is the one to place next. */
export function remainingShips(placed: ShipPlacement[]): number[] {
  const remaining = [...SHIP_LENGTHS] as number[];
  for (const s of placed) {
    const i = remaining.indexOf(s.length);
    if (i !== -1) remaining.splice(i, 1);
  }
  return remaining;
}

/** The status line shown above the placement board. */
export function placementStatus(view: PlayerView): string {
  if (view.phase === 'waiting_for_opponent') return 'Waiting for an opponent to join. You can place your ships now.';
  return view.opponentShipsPlaced ? 'Your opponent is ready. Place your ships.' : 'Place your ships.';
}

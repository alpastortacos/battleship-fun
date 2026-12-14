import { coordKey, shipCells } from '../../../shared/fleet';
import type { PlayerView, ShipPlacement, Shot, ShotOutcome, ShotResponse } from '../../../shared/types';
import { coordName, type CellDisplay } from '../../shared/grid/coords';

/** The mark drawn in a cell for each shot result. */
export const MARK: Record<ShotOutcome, string> = { miss: '•', hit: '✕', sunk: '✕' };

/** Shot results keyed by coordKey, for O(1) lookup while rendering a board. */
export const shotMap = (shots: Shot[]) => new Map(shots.map((s) => [coordKey(s), s.result]));

/** Number of shots that hit a ship (including the shot that sank it). */
export const hitCount = (shots: Shot[]) => shots.filter((s) => s.result !== 'miss').length;

/** A cell on the player's own board: their ship (if any) plus the opponent's shot there (if any). */
export function ownCell(shipHere: boolean, shot: ShotOutcome | undefined): CellDisplay {
  return { className: [shipHere ? 'ship' : '', shot ?? ''].join(' '), label: shot ? MARK[shot] : undefined };
}

/** A cell on the target board: only the player's own shot there, else unknown. */
export function targetCell(shot: ShotOutcome | undefined): CellDisplay {
  return { className: shot ?? 'unknown', label: shot ? MARK[shot] : undefined };
}

/** Every cell covered by the player's ships, as coordKeys, for O(1) lookup while rendering. */
export const shipCellSet = (ships: ShipPlacement[]) => new Set(ships.flatMap(shipCells).map(coordKey));

export const isMyTurn = (view: PlayerView) => view.phase === 'playing' && view.currentTurn === view.you;

/** CSS classes for the status line: highlighted on the player's turn and when the game is over. */
export function statusClass(view: PlayerView): string {
  return ['status', isMyTurn(view) ? 'my-turn' : '', view.phase === 'finished' ? 'over' : '']
    .filter(Boolean)
    .join(' ');
}

/** The status line shown above the boards. */
export function statusText(view: PlayerView): string {
  switch (view.phase) {
    case 'finished':
      return view.winner === view.you ? '🎉 You won!' : 'You lost. All your ships were sunk.';
    case 'waiting_for_opponent':
      return 'Waiting for an opponent to join…';
    case 'placing':
      return 'Waiting for your opponent to place their ships…';
    case 'playing':
      return isMyTurn(view) ? 'Your turn: fire at the target board.' : "Opponent's turn…";
  }
}

/** Hide the "Last shot" line once the board is clear again (the opponent left and the match restarted). */
export const showLastShot = (view: PlayerView) => view.myShots.length > 0;

/** Describes the result of the player's own shot. */
export function shotMessage(row: number, col: number, res: ShotResponse): string {
  const where = coordName(row, col);
  if (res.result === 'miss') return `${where}: miss.`;
  if (res.result === 'hit') return `${where}: hit!`;
  return `${where}: hit, and you sank a ship of length ${res.sunkLength}!`;
}

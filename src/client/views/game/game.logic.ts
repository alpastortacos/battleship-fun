import { coordKey } from '../../../shared/fleet';
import { SHIP_LENGTHS, type PlayerView, type Shot, type ShotOutcome, type ShotResponse } from '../../../shared/types';
import { coordName, type CellDisplay } from '../../components/coords';

export const TOTAL_SHIP_CELLS = SHIP_LENGTHS.reduce((a, b) => a + b, 0);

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

export const isMyTurn = (view: PlayerView) => view.phase === 'playing' && view.currentTurn === view.you;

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

/** Describes the result of the player's own shot. */
export function shotMessage(row: number, col: number, res: ShotResponse): string {
  const where = coordName(row, col);
  if (res.result === 'miss') return `${where}: miss.`;
  if (res.result === 'hit') return `${where}: hit!`;
  return `${where}: hit, and you sank a ship of length ${res.sunkLength}!`;
}

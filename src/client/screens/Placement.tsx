import { useState } from 'react';
import { coordKey, randomFleet, shipCells, validatePlacements } from '../../shared/fleet';
import type { Orientation, PlayerView, ShipPlacement } from '../../shared/types';
import { api } from '../api/matches';
import type { Session } from '../api/session';
import { Board } from '../components/Board';
import { remainingShips } from '../logic/placement';

interface Props {
  session: Session;
  view: PlayerView;
  onPlaced: (v: PlayerView) => void;
}

/**
 * Click-to-place: pick a ship from the list, choose an orientation, and click
 * the top-left cell. The server validates the fleet again on submit.
 */
export function Placement({ session, view, onPlaced }: Props) {
  const [ships, setShips] = useState<ShipPlacement[]>([]);
  const [orientation, setOrientation] = useState<Orientation>('H');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Ships still to place; the next one in the list is selected automatically.
  const remaining = remainingShips(ships);
  const nextLength = remaining[0];

  const occupied = new Set(ships.flatMap(shipCells).map(coordKey));

  const place = (row: number, col: number) => {
    if (nextLength === undefined) return;
    const ship: ShipPlacement = { length: nextLength, row, col, orientation };
    const problem = validatePlacements([...ships, ship]);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setShips([...ships, ship]);
  };

  const submit = async () => {
    setSubmitting(true);
    try {
      onPlaced(await api.placeShips(session, ships));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section>
      <p className="status">
        {view.phase === 'waiting_for_opponent'
          ? 'Waiting for an opponent to join. You can place your ships now.'
          : view.opponentShipsPlaced
            ? 'Your opponent is ready. Place your ships.'
            : 'Place your ships.'}
      </p>
      <div className="placement">
        <Board
          title="Your fleet"
          cell={(r, c) => ({ className: occupied.has(coordKey({ row: r, col: c })) ? 'ship' : '' })}
          onCellClick={place}
          disabled={nextLength === undefined}
        />
        <div className="controls">
          <p>
            {nextLength !== undefined ? (
              <>
                Placing ship of length <strong>{nextLength}</strong>. Click its top-left cell.
              </>
            ) : (
              'All ships placed.'
            )}
          </p>
          <p>Remaining: {remaining.length ? remaining.join(', ') : 'none'}</p>
          <button onClick={() => setOrientation(orientation === 'H' ? 'V' : 'H')}>
            Orientation: {orientation === 'H' ? 'Horizontal →' : 'Vertical ↓'}
          </button>
          <button onClick={() => (setShips(randomFleet()), setError(null))}>Random</button>
          <button onClick={() => (setShips([]), setError(null))}>Reset</button>
          <button className="primary" disabled={remaining.length > 0 || submitting} onClick={submit}>
            Submit fleet
          </button>
          {error && <p className="error">{error}</p>}
        </div>
      </div>
    </section>
  );
}

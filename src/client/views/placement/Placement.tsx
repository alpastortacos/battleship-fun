import { useRef, useState } from 'react';
import { coordKey, randomFleet, shipCells, validatePlacements } from '../../../shared/fleet';
import type { Orientation, PlayerView, ShipPlacement } from '../../../shared/types';
import type { MatchClient } from '../../api/matches';
import { Grid } from '../../shared/grid/Grid';
import './placement.css';
import { placementCell, placementStatus, remainingShips } from './placement.logic';

interface Props {
  client: MatchClient;
  view: PlayerView;
  onPlaced: (v: PlayerView) => void;
}

/**
 * Click-to-place: pick a ship from the list, choose an orientation, and click
 * the top-left cell. The server validates the fleet again on submit.
 */
export function Placement({ client, view, onPlaced }: Props) {
  const [ships, setShips] = useState<ShipPlacement[]>([]);
  const [orientation, setOrientation] = useState<Orientation>('H');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // The ref blocks a second click that lands before React re-renders with submitting=true.
  const inFlight = useRef(false);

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

  const randomize = () => {
    setShips(randomFleet());
    setError(null);
  };

  const reset = () => {
    setShips([]);
    setError(null);
  };

  const submit = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    try {
      onPlaced(await client.placeShips(ships));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  return (
    <section>
      <p className="status">{placementStatus(view)}</p>
      <div className="placement">
        <Grid
          title="Your fleet"
          cell={(r, c) => placementCell(occupied.has(coordKey({ row: r, col: c })))}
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
          <button onClick={randomize}>Random</button>
          <button onClick={reset}>Reset</button>
          <button className="primary" disabled={remaining.length > 0 || submitting} onClick={submit}>
            Submit fleet
          </button>
          {error && <p className="error">{error}</p>}
        </div>
      </div>
    </section>
  );
}

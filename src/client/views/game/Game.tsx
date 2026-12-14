import { useRef, useState } from 'react';
import { TOTAL_SHIP_CELLS, coordKey } from '../../../shared/fleet';
import type { PlayerView } from '../../../shared/types';
import type { MatchClient } from '../../api/matches';
import { Grid } from '../../shared/grid/Grid';
import './game.css';
import {
  hitCount,
  isMyTurn,
  ownCell,
  shipCellSet,
  shotMap,
  shotMessage,
  showLastShot,
  statusClass,
  statusText,
  targetCell,
} from './game.logic';
import { Legend } from './Legend';

interface Props {
  client: MatchClient;
  view: PlayerView;
  /** Re-fetches the view; resolves once it has been applied. */
  onChange: () => Promise<void>;
}

export function Game({ client, view, onChange }: Props) {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [firing, setFiring] = useState(false);
  // The ref blocks a second click that lands before React re-renders with firing=true.
  const inFlight = useRef(false);

  const myShipCells = shipCellSet(view.myShips);
  const incoming = shotMap(view.opponentShots);
  const outgoing = shotMap(view.myShots);
  const myTurn = isMyTurn(view);

  const fire = async (row: number, col: number) => {
    if (inFlight.current) return;
    if (outgoing.has(coordKey({ row, col }))) return; // already fired here; skip the request
    inFlight.current = true;
    setFiring(true);
    try {
      setMessage(shotMessage(row, col, await client.fire(row, col)));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      // Keep the board disabled until the refreshed view shows whose turn it is now.
      await onChange();
      inFlight.current = false;
      setFiring(false);
    }
  };

  return (
    <section>
      <p className={statusClass(view)}>
        {statusText(view)}
      </p>
      {message && showLastShot(view) && <p className="message">Last shot: {message}</p>}
      {error && <p className="error">{error}</p>}
      <div className="boards">
        <Grid
          title={`Your board (hits taken: ${hitCount(view.opponentShots)}/${myShipCells.size})`}
          cell={(r, c) => {
            const k = coordKey({ row: r, col: c });
            return ownCell(myShipCells.has(k), incoming.get(k));
          }}
        />
        <Grid
          title={`Target board (hits: ${hitCount(view.myShots)}/${TOTAL_SHIP_CELLS})`}
          cell={(r, c) => targetCell(outgoing.get(coordKey({ row: r, col: c })))}
          onCellClick={fire}
          disabled={!myTurn || firing}
        />
      </div>
      <Legend />
    </section>
  );
}

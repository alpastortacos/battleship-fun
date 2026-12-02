import { useState } from 'react';
import { coordKey, shipCells } from '../../shared/fleet';
import type { PlayerView } from '../../shared/types';
import { api } from '../api/matches';
import type { Session } from '../api/session';
import { Board } from '../components/Board';
import { MARK, TOTAL_SHIP_CELLS, hitCount, isMyTurn, shotMap, shotMessage, statusText } from '../logic/game';

interface Props {
  session: Session;
  view: PlayerView;
  /** Re-fetches the view; resolves once it has been applied. */
  onChange: () => Promise<void>;
}

export function Game({ session, view, onChange }: Props) {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [firing, setFiring] = useState(false);

  const myShipCells = new Set(view.myShips.flatMap(shipCells).map(coordKey));
  const incoming = shotMap(view.opponentShots);
  const outgoing = shotMap(view.myShots);
  const myTurn = isMyTurn(view);

  const fire = async (row: number, col: number) => {
    if (outgoing.has(coordKey({ row, col }))) return; // already fired here; skip the request
    setFiring(true);
    try {
      setMessage(shotMessage(row, col, await api.fire(session, row, col)));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      // Keep the board disabled until the refreshed view shows whose turn it is now.
      await onChange();
      setFiring(false);
    }
  };

  return (
    <section>
      <p className={`status ${myTurn ? 'my-turn' : ''} ${view.phase === 'finished' ? 'over' : ''}`}>
        {statusText(view)}
      </p>
      {message && <p className="message">Last shot: {message}</p>}
      {error && <p className="error">{error}</p>}
      <div className="boards">
        <Board
          title={`Your board (hits taken: ${hitCount(view.opponentShots)}/${myShipCells.size})`}
          cell={(r, c) => {
            const k = coordKey({ row: r, col: c });
            const shot = incoming.get(k);
            const cls = [myShipCells.has(k) ? 'ship' : '', shot ?? ''].join(' ');
            return { className: cls, label: shot ? MARK[shot] : undefined };
          }}
        />
        <Board
          title={`Target board (hits: ${hitCount(view.myShots)}/${TOTAL_SHIP_CELLS})`}
          cell={(r, c) => {
            const shot = outgoing.get(coordKey({ row: r, col: c }));
            return { className: shot ?? 'unknown', label: shot ? MARK[shot] : undefined };
          }}
          onCellClick={fire}
          disabled={!myTurn || firing}
        />
      </div>
      <p className="legend">
        <span className="swatch ship" /> ship <span className="swatch hit" /> hit{' '}
        <span className="swatch sunk" /> sunk <span className="swatch miss" /> miss
      </p>
    </section>
  );
}

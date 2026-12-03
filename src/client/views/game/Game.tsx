import { useState } from 'react';
import { TOTAL_SHIP_CELLS, coordKey, shipCells } from '../../../shared/fleet';
import type { PlayerView } from '../../../shared/types';
import type { MatchClient } from '../../api/matches';
import { Board } from '../../ui/board/Board';
import './game.css';
import { hitCount, isMyTurn, ownCell, shotMap, shotMessage, statusText, targetCell } from './game.logic';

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

  const myShipCells = new Set(view.myShips.flatMap(shipCells).map(coordKey));
  const incoming = shotMap(view.opponentShots);
  const outgoing = shotMap(view.myShots);
  const myTurn = isMyTurn(view);

  const fire = async (row: number, col: number) => {
    if (outgoing.has(coordKey({ row, col }))) return; // already fired here; skip the request
    setFiring(true);
    try {
      setMessage(shotMessage(row, col, await client.fire(row, col)));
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
            return ownCell(myShipCells.has(k), incoming.get(k));
          }}
        />
        <Board
          title={`Target board (hits: ${hitCount(view.myShots)}/${TOTAL_SHIP_CELLS})`}
          cell={(r, c) => targetCell(outgoing.get(coordKey({ row: r, col: c })))}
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

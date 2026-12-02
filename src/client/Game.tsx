import { useState } from 'react';
import { coordKey, shipCells } from '../shared/fleet';
import { SHIP_LENGTHS, type PlayerView, type Shot } from '../shared/types';
import { api, type Session } from './api';
import { Board, coordName } from './Board';

interface Props {
  session: Session;
  view: PlayerView;
  onChange: () => Promise<void>;
}

const shotMap = (shots: Shot[]) => new Map(shots.map((s) => [coordKey(s), s.result]));
const TOTAL_SHIP_CELLS = SHIP_LENGTHS.reduce((a, b) => a + b, 0);
const MARK = { miss: '•', hit: '✕', sunk: '✕' } as const;

export function Game({ session, view, onChange }: Props) {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [firing, setFiring] = useState(false);

  const myShipCells = new Set(view.myShips.flatMap(shipCells).map(coordKey));
  const incoming = shotMap(view.opponentShots);
  const outgoing = shotMap(view.myShots);
  const myTurn = view.phase === 'playing' && view.currentTurn === view.you;

  const fire = async (row: number, col: number) => {
    if (outgoing.has(coordKey({ row, col }))) return; // already fired here; skip the request
    setFiring(true);
    try {
      const res = await api.fire(session, row, col);
      const where = coordName(row, col);
      setMessage(
        res.result === 'miss'
          ? `${where}: miss.`
          : res.result === 'hit'
            ? `${where}: hit!`
            : `${where}: hit, and you sank a ship of length ${res.sunkLength}!`,
      );
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      // Keep the board disabled until the refreshed view shows whose turn it is now.
      await onChange();
      setFiring(false);
    }
  };

  let status: string;
  if (view.phase === 'finished') {
    status = view.winner === view.you ? '🎉 You won!' : 'You lost. All your ships were sunk.';
  } else if (view.phase !== 'playing') {
    status =
      view.phase === 'waiting_for_opponent'
        ? 'Waiting for an opponent to join…'
        : 'Waiting for your opponent to place their ships…';
  } else {
    status = myTurn ? 'Your turn: fire at the target board.' : "Opponent's turn…";
  }

  const hitsTaken = view.opponentShots.filter((s) => s.result !== 'miss').length;
  const hitsMade = view.myShots.filter((s) => s.result !== 'miss').length;

  return (
    <section>
      <p className={`status ${myTurn ? 'my-turn' : ''} ${view.phase === 'finished' ? 'over' : ''}`}>
        {status}
      </p>
      {message && <p className="message">Last shot: {message}</p>}
      {error && <p className="error">{error}</p>}
      <div className="boards">
        <Board
          title={`Your board (hits taken: ${hitsTaken}/${myShipCells.size})`}
          cell={(r, c) => {
            const k = coordKey({ row: r, col: c });
            const shot = incoming.get(k);
            const cls = [myShipCells.has(k) ? 'ship' : '', shot ?? ''].join(' ');
            return { className: cls, label: shot ? MARK[shot] : undefined };
          }}
        />
        <Board
          title={`Target board (hits: ${hitsMade}/${TOTAL_SHIP_CELLS})`}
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
        <span className="swatch miss" /> miss
      </p>
    </section>
  );
}

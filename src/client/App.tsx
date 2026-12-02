import { useCallback, useEffect, useRef, useState } from 'react';
import type { PlayerView } from '../shared/types';
import { api, clearSession, loadSession, saveSession, type Session } from './api';
import { Game } from './Game';
import { Lobby } from './Lobby';
import { Placement } from './Placement';

const POLL_MS = 1500;

export function App() {
  const [session, setSession] = useState<Session | null>(loadSession);
  const [view, setView] = useState<PlayerView | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Each request takes a sequence number; only the latest one may update state. Bumping it
  // (on session change or a fresher view from a POST) discards responses already in flight.
  const seqRef = useRef(0);

  const refresh = useCallback(async () => {
    if (!session) return;
    const seq = ++seqRef.current;
    try {
      const next = await api.getView(session);
      if (seq !== seqRef.current) return;
      setView(next);
      setError(null);
    } catch (e) {
      if (seq !== seqRef.current) return;
      setError((e as Error).message);
    }
  }, [session]);

  // Simple polling keeps both tabs in sync (no real-time push required).
  useEffect(() => {
    if (!session) return;
    refresh();
    const id = setInterval(refresh, POLL_MS);
    return () => clearInterval(id);
  }, [session, refresh]);

  const start = (s: Session) => {
    seqRef.current++;
    saveSession(s);
    setView(null);
    setSession(s);
  };

  const leave = () => {
    seqRef.current++;
    clearSession();
    setSession(null);
    setView(null);
    setError(null);
  };

  // The POST response is newer than any poll in flight, so drop those polls.
  const placed = (v: PlayerView) => {
    seqRef.current++;
    setView(v);
  };

  let body;
  if (!session) {
    body = <Lobby onJoined={start} />;
  } else if (!view) {
    body = <p>{error ? `Error: ${error}` : 'Loading…'}</p>;
  } else if (!view.myShipsPlaced) {
    body = <Placement session={session} view={view} onPlaced={placed} />;
  } else {
    body = <Game session={session} view={view} onChange={refresh} />;
  }

  return (
    <main>
      <header>
        <h1>Battleship</h1>
        {session && (
          <div className="session">
            Match <strong className="code">{session.matchId}</strong> · You are{' '}
            <strong>Player {session.playerId}</strong>
            <button onClick={leave}>Leave</button>
          </div>
        )}
      </header>
      {session && error && view && <p className="error">Connection problem: {error}</p>}
      {body}
    </main>
  );
}

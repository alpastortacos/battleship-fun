import { useMatch } from './hooks/useMatch';
import { Game } from './views/game/Game';
import { Lobby } from './views/lobby/Lobby';
import { Placement } from './views/placement/Placement';

export function App() {
  const { session, view, error, notice, refresh, start, leave, applyView } = useMatch();

  let body;
  if (!session) {
    body = <Lobby onJoined={start} notice={notice} />;
  } else if (!view) {
    body = <p>{error ? `Error: ${error}` : 'Loading…'}</p>;
  } else if (!view.myShipsPlaced) {
    body = <Placement session={session} view={view} onPlaced={applyView} />;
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

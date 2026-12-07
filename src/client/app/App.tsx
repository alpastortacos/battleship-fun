import { Game } from '../views/game/Game';
import { Lobby } from '../views/lobby/Lobby';
import { Placement } from '../views/placement/Placement';
import { pickScreen } from './screen';
import { useMatch } from './useMatch';

export function App() {
  const { session, client, view, error, notice, refresh, start, leave, applyView } = useMatch();

  let body;
  switch (pickScreen(session, view)) {
    case 'lobby':
      body = <Lobby onJoined={start} notice={notice} />;
      break;
    case 'loading':
      body = <p>{error ? `Error: ${error}` : 'Loading…'}</p>;
      break;
    case 'placement':
      body = <Placement client={client!} view={view!} onPlaced={applyView} />;
      break;
    case 'game':
      body = <Game client={client!} view={view!} onChange={refresh} />;
      break;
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

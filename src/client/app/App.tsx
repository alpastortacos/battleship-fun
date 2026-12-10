// RENDERING: lays out the page and renders what screen.ts decided. State lives in useMatch;
// decisions live in screen.ts. Keep conditions here to the switch on screen.kind.

import { Game } from '../views/game/Game';
import { Lobby } from '../views/lobby/Lobby';
import { Placement } from '../views/placement/Placement';
import { connectionWarning, pickScreen, type Screen } from './screen';
import { SessionBar } from './SessionBar';
import { useMatch, type MatchActions } from './useMatch';

export function App() {
  const { state, actions } = useMatch();
  const warning = connectionWarning(state);

  return (
    <main>
      <header>
        <h1>Battleship</h1>
        {state.session && <SessionBar session={state.session} onLeave={actions.leave} />}
      </header>
      {warning && <p className="error">{warning}</p>}
      <ScreenView screen={pickScreen(state)} actions={actions} />
    </main>
  );
}

function ScreenView({ screen, actions }: { screen: Screen; actions: MatchActions }) {
  switch (screen.kind) {
    case 'lobby':
      return <Lobby onJoined={actions.start} notice={screen.notice} />;
    case 'loading':
      return <p>{screen.error ? `Error: ${screen.error}` : 'Loading…'}</p>;
    case 'placement':
      return <Placement client={screen.client} view={screen.view} onPlaced={actions.applyView} />;
    case 'game':
      return <Game client={screen.client} view={screen.view} onChange={actions.refresh} />;
  }
}

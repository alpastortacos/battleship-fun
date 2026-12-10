import type { Session } from '../session/session';

interface Props {
  session: Session;
  onLeave: () => void;
}

/** "Match ABC123 · You are Player 1 · Leave", shown in the header while in a match. */
export function SessionBar({ session, onLeave }: Props) {
  return (
    <div className="session">
      Match <strong className="code">{session.matchId}</strong> · You are{' '}
      <strong>Player {session.playerId}</strong>
      <button onClick={onLeave}>Leave</button>
    </div>
  );
}

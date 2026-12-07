import { useRef, useState } from 'react';
import { api } from '../../api/matches';
import type { Session } from '../../session/session';
import './lobby.css';

interface Props {
  onJoined: (s: Session) => void;
  /** Why the player was sent back here, if they didn't leave on purpose. */
  notice?: string | null;
}

export function Lobby({ onJoined, notice }: Props) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // The ref blocks a second click that lands before React re-renders with pending=true.
  const inFlight = useRef(false);

  const run = async (fn: () => Promise<Session>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    try {
      setError(null);
      onJoined(await fn());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  };

  return (
    <section className="lobby">
      {notice && <p className="notice">{notice}</p>}
      <div className="card">
        <h2>New match</h2>
        <p>Create a match, then share its code with your opponent.</p>
        <button onClick={() => run(api.createMatch)} disabled={pending}>
          Create match
        </button>
      </div>
      <div className="card">
        <h2>Join match</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (code.trim()) run(() => api.joinMatch(code));
          }}
        >
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Match code"
            maxLength={12}
          />
          <button type="submit" disabled={pending || !code.trim()}>
            Join
          </button>
        </form>
      </div>
      {error && <p className="error">{error}</p>}
    </section>
  );
}

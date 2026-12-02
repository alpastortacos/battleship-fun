import { useState } from 'react';
import { api } from '../api/matches';
import type { Session } from '../api/session';

export function Lobby({ onJoined }: { onJoined: (s: Session) => void }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<Session>) => {
    try {
      setError(null);
      onJoined(await fn());
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <section className="lobby">
      <div className="card">
        <h2>New match</h2>
        <p>Create a match, then share its code with your opponent.</p>
        <button onClick={() => run(api.createMatch)}>Create match</button>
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
          <button type="submit" disabled={!code.trim()}>
            Join
          </button>
        </form>
      </div>
      {error && <p className="error">{error}</p>}
    </section>
  );
}

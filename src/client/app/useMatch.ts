import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PlayerView } from '../../shared/types';
import { ApiError } from '../api/http';
import { matchClient } from '../api/matches';
import { clearSession, loadSession, saveSession, type Session } from '../session/session';

const POLL_MS = 1500;

/**
 * Owns the player's session and the latest PlayerView, and polls the server to keep it fresh.
 * This is the only place `view` is set.
 */
export function useMatch() {
  const [session, setSession] = useState<Session | null>(loadSession);
  const [view, setView] = useState<PlayerView | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Shown in the Lobby when the player was sent back there involuntarily. */
  const [notice, setNotice] = useState<string | null>(null);

  // Each request takes a sequence number; only the latest one may update state. Bumping it
  // (on session change or a fresher view from a POST) discards responses already in flight.
  const seqRef = useRef(0);

  /** The session's routes; views receive this instead of the session and its token. */
  const client = useMemo(() => (session ? matchClient(session) : null), [session]);

  const refresh = useCallback(async () => {
    if (!session || !client) return;
    const seq = ++seqRef.current;
    try {
      const next = await client.getView();
      if (seq !== seqRef.current) return;
      setView(next);
      setError(null);
    } catch (e) {
      if (seq !== seqRef.current) return;
      // 403/404 won't recover (e.g. the server restarted and forgot the match): stop polling.
      if (e instanceof ApiError && (e.status === 403 || e.status === 404)) {
        leave();
        setNotice(`Match ${session.matchId} is no longer available. The server may have restarted.`);
        return;
      }
      setError((e as Error).message);
    }
    // `leave` needn't be a dependency: it only touches the ref, storage and state setters.
  }, [session, client]);

  // Simple polling keeps both tabs in sync (no real-time push required).
  useEffect(() => {
    if (!session) return;
    refresh();
    const id = setInterval(refresh, POLL_MS);
    return () => clearInterval(id);
  }, [session, refresh]);

  /** Enter a match after creating or joining it. */
  const start = (s: Session) => {
    seqRef.current++;
    setNotice(null);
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

  /** Apply a view returned by a POST; it is newer than any poll in flight, so drop those polls. */
  const applyView = (v: PlayerView) => {
    seqRef.current++;
    setView(v);
  };

  return { session, client, view, error, notice, refresh, start, leave, applyView };
}

import { useCallback, useEffect, useRef, useState } from 'react';
import type { PlayerView } from '../../shared/types';
import { api } from '../api/matches';
import { clearSession, loadSession, saveSession, type Session } from '../api/session';

const POLL_MS = 1500;

/**
 * Owns the player's session and the latest PlayerView, and polls the server to keep it fresh.
 * This is the only place `view` is set.
 */
export function useMatch() {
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

  /** Enter a match after creating or joining it. */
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

  /** Apply a view returned by a POST; it is newer than any poll in flight, so drop those polls. */
  const applyView = (v: PlayerView) => {
    seqRef.current++;
    setView(v);
  };

  return { session, view, error, refresh, start, leave, applyView };
}

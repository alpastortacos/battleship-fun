import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PlayerView } from '../../shared/types';
import { ApiError } from '../api/http';
import { matchClient, type MatchClient } from '../api/matches';
import { clearSession, loadSession, saveSession, type Session } from '../session/session';

/**
 * STATE: everything the app knows about the player's match. useMatch owns it; screen.ts
 * reads it to decide what to show; App.tsx renders that. Nothing else writes it.
 */
export interface MatchState {
  /** The player's seat, or null in the lobby. Persisted per tab in sessionStorage. */
  session: Session | null;
  /** The session's routes (null without a session). Views get this, never the token. */
  client: MatchClient | null;
  /** The latest view from the server, or null until the first one arrives. */
  view: PlayerView | null;
  /** The last failed poll's message; cleared by the next success. */
  error: string | null;
  /** Why the player was sent back to the lobby, if they didn't leave on purpose. */
  notice: string | null;
}

/** ACTIONS: the only ways to change MatchState. */
export interface MatchActions {
  /** Enter a match after creating or joining it. */
  start(s: Session): void;
  /** Leave the match and return to the lobby. */
  leave(): void;
  /** Fetch the view now; resolves once it has been applied (or dropped as stale). */
  refresh(): Promise<void>;
  /** Apply a view returned by a POST (it is newer than any poll in flight). */
  applyView(v: PlayerView): void;
}

const POLL_MS = 1500;

/**
 * Owns MatchState and keeps it fresh by polling. Two invariants:
 * 1. This is the only place `view` is set.
 * 2. Every write to `view` outside `refresh` bumps `seqRef` first, so an older poll still
 *    in flight can't overwrite it.
 */
export function useMatch(): { state: MatchState; actions: MatchActions } {
  // ---- state
  const [session, setSession] = useState<Session | null>(loadSession);
  const [view, setView] = useState<PlayerView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const client = useMemo(() => (session ? matchClient(session) : null), [session]);

  // ---- sequence guard: each request takes a number; only the latest may update state.
  const seqRef = useRef(0);

  // ---- session lifecycle
  const start = (s: Session) => {
    seqRef.current++;
    setNotice(null);
    saveSession(s);
    setView(null);
    setSession(s);
  };

  /** Drops the session locally. Used directly when the server has already forgotten the match. */
  const exitMatch = () => {
    seqRef.current++;
    clearSession();
    setSession(null);
    setView(null);
    setError(null);
  };

  /** The player clicked Leave: free the seat on the server, and exit locally without waiting. */
  const leave = () => {
    client?.leave().catch(() => {}); // if it fails, the match is likely gone already
    exitMatch();
  };

  // ---- polling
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
        exitMatch();
        setNotice(`Match ${session.matchId} is no longer available. The server may have restarted.`);
        return;
      }
      setError((e as Error).message);
    }
    // `exitMatch` needn't be a dependency: it only touches the ref, storage and state setters.
  }, [session, client]);

  // Simple polling keeps both tabs in sync (no real-time push required).
  useEffect(() => {
    if (!session) return;
    refresh();
    const id = setInterval(refresh, POLL_MS);
    return () => clearInterval(id);
  }, [session, refresh]);

  // ---- applying POST results
  const applyView = (v: PlayerView) => {
    seqRef.current++;
    setView(v);
  };

  return {
    state: { session, client, view, error, notice },
    actions: { start, leave, refresh, applyView },
  };
}

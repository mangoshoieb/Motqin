// The backend knows a session's *status* but not how far its clock has run,
// so a reload would otherwise restart every running/paused session at 00:00.
// We keep a tiny per-session record in localStorage and rebuild the elapsed
// time from it (plus the wall-clock time that passed while it was running).

import { momentMs } from "./date";

const KEY_PREFIX = "motqin:session-clock:";

interface SessionClockRecord {
  elapsedSeconds: number;
  running: boolean;
  savedAt: number; // epoch ms
}

const storage = () => (typeof window === "undefined" ? null : window.localStorage);

export const saveSessionClock = (sessionId: string, elapsedSeconds: number, running: boolean) => {
  try {
    const record: SessionClockRecord = { elapsedSeconds, running, savedAt: Date.now() };
    storage()?.setItem(KEY_PREFIX + sessionId, JSON.stringify(record));
  } catch {
    // Storage full / disabled — the clock just won't survive a reload.
  }
};

export const clearSessionClock = (sessionId: string) => {
  try {
    storage()?.removeItem(KEY_PREFIX + sessionId);
  } catch {
    // ignore
  }
};

/**
 * Elapsed seconds for a session as of now, or null when nothing was stored.
 * `serverRunning` decides whether time that passed since the last save counts:
 * a session the server says is paused shouldn't keep growing just because the
 * tab was closed while our last record still said "running".
 */
export const restoreSessionClock = (sessionId: string, serverRunning: boolean): number | null => {
  try {
    const raw = storage()?.getItem(KEY_PREFIX + sessionId);
    if (!raw) return null;
    const record = JSON.parse(raw) as SessionClockRecord;
    const passed = serverRunning && record.running ? Math.floor((Date.now() - record.savedAt) / 1000) : 0;
    return Math.max(0, record.elapsedSeconds + passed);
  } catch {
    return null;
  }
};

/**
 * The backend sends timestamps with no timezone at all —
 * "2026-09-26T17:20:58.3478948" — and they are UTC. `new Date()` reads a
 * string like that as *local* time, so on a UTC+3 machine a session that
 * started a minute ago parses as three hours old. Anything derived from it
 * (how far a session has run, whether its time is up) is then wrong by the
 * whole offset, so every server timestamp goes through here.
 */
export const parseServerDate = (value?: string | null): number | null => momentMs(value);

/** Fallback when nothing is stored locally: seconds since the server's startTime. */
export const elapsedSinceStart = (startTime?: string | null): number | null => {
  const started = parseServerDate(startTime);
  if (started === null) return null;
  return Math.max(0, Math.floor((Date.now() - started) / 1000));
};

/**
 * Whole minutes the server adds for `seconds` of extra time
 * (`StudySessionService` rounding: a part over 20 s makes a minute).
 * → 0 means "nothing to add": the server refuses add-time then (400)
 */
export const extraMinutesFor = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds));
  return Math.floor(s / 60) + (s % 60 > 20 ? 1 : 0);
};


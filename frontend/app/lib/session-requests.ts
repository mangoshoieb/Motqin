// Coordination between the two places that start and stop study sessions —
// the execution board and the floating timer (GlobalSessionTimer).
//
// 1. A stop pressed a few seconds after a start used to reach the server
//    before the start had landed. The server then refused it ("Only
//    in-progress sessions with a start time can be paused"), and the start
//    arriving afterwards left a session running that the UI thought was
//    stopped. Every start is tracked here, and a pause waits for it first.
//
// 2. When the floating timer finds the server isn't running a session any
//    more, it tells the board, which then takes that session's state from
//    the server instead of re-adopting the clock from its own stale row.

type StartOutcome = "none" | "ok" | "failed";

const pendingStarts = new Map<string, Promise<unknown>>();

/** Registers the request that starts `sessionId`; returns it unchanged. */
export const trackSessionStart = <T>(sessionId: string, request: Promise<T>): Promise<T> => {
  pendingStarts.set(sessionId, request);
  const forget = () => {
    if (pendingStarts.get(sessionId) === request) pendingStarts.delete(sessionId);
  };
  request.then(forget, forget);
  return request;
};

/**
 * Waits for a start of `sessionId` that's still on its way. "failed" means
 * the session never started, so there's nothing to pause.
 */
export const waitForSessionStart = async (sessionId: string): Promise<StartOutcome> => {
  const pending = pendingStarts.get(sessionId);
  if (!pending) return "none";
  try {
    await pending;
    return "ok";
  } catch {
    return "failed";
  }
};

const stoppedListeners = new Set<(sessionId: string) => void>();

/** The board listens for sessions the server has stopped behind its back. */
export const onSessionStoppedOnServer = (listener: (sessionId: string) => void) => {
  stoppedListeners.add(listener);
  return () => {
    stoppedListeners.delete(listener);
  };
};

export const reportSessionStoppedOnServer = (sessionId: string) => {
  stoppedListeners.forEach((listener) => listener(sessionId));
};

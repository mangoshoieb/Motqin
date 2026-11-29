"use client";

import { useAuthKind } from "@/app/hooks/useAuthKind";
import { GlobalSessionTimer } from "./GlobalSessionTimer";

// Mounted once in the root layout, so the running session's floating clock
// follows the student onto every page — the home page and the other public
// pages too, not just the signed-in area. Nothing for visitors without an
// account or a guest trial (they have no sessions).
export const SessionTimerHost = () => {
  const authKind = useAuthKind();
  if (authKind === "none") return null;
  return <GlobalSessionTimer />;
};

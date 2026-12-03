"use client";

import { usePathname } from "next/navigation";
import { useAuthKind } from "@/app/hooks/useAuthKind";
import { GlobalSessionTimer } from "./GlobalSessionTimer";

// The sign-in / sign-up steps. Someone there is signing in (again), often
// with an old token still stored, so asking the server for their running
// session only ends in a 401.
const AUTH_PAGES = ["/sign-in", "/sign-up", "/verify-phone", "/complete-profile", "/google-phone"];

// Mounted once in the root layout, so the running session's floating clock
// follows the student onto every page — the home page and the other public
// pages too, not just the signed-in area. Nothing for visitors without an
// account or a guest trial (they have no sessions), nor on the auth pages.
export const SessionTimerHost = () => {
  const authKind = useAuthKind();
  const pathname = usePathname();
  if (authKind === "none") return null;
  if (AUTH_PAGES.some((page) => pathname === page || pathname.startsWith(`${page}/`))) return null;
  return <GlobalSessionTimer />;
};

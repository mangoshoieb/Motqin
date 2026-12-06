"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { authStorage } from "../lib/auth-storage";
import { clearInviterCode } from "../lib/invite-code";
import { clearAccountType } from "../lib/account-type";
import { authReturnPath } from "../lib/auth-gate.store";
import { useGuestStore } from "../lib/guest.store";
import { GuestUpgradeResult } from "../types/auth.types";
import { tx } from "@/app/lib/i18n";

// Shared finish line for every sign-in/sign-up (Google, phone):
// store the new tokens, drop whatever the cache held for the previous
// session (a guest, usually), and go back to where the popup sent them from.
export function useAuthSuccess() {
  const router = useRouter();
  const queryClient = useQueryClient();

  return (
    tokens: { token: string; refreshToken: string },
    result?: GuestUpgradeResult
  ) => {
    authStorage.setTokens(tokens.token, tokens.refreshToken);
    // Signed in: the invite code has been sent (or no longer applies).
    clearInviterCode();
    clearAccountType();
    useGuestStore.getState().clear();

    if (result?.guestDataDiscarded) {
      toast.warning(tx("لم تُنقل بيانات التجربة", "Your trial data wasn't moved"), {
        description:
          tx("هذا الحساب مسجّل لدينا من قبل، فسجّلنا دخولك إليه. ما أنجزته كزائر لم يُنقل إلى هذا الحساب.", "This account already existed, so we signed you in to it. What you did as a guest wasn't moved to it."),
        duration: 10_000,
      });
    }

    queryClient.resetQueries();
    router.replace(authReturnPath.take() ?? "/");
  };
}

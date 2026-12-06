"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { authService } from "../services/auth.services";
import { authStorage } from "../lib/auth-storage";
import { authReturnPath, useAuthGate } from "../lib/auth-gate.store";
import { useGuestStore } from "../lib/guest.store";
import { toastApiError } from "../lib/api-error";
import { AccountType, setAccountType } from "../lib/account-type";
import { tx } from "@/app/lib/i18n";

const WELCOME: Record<AccountType, string> = {
  get Student() { return tx("جرّب كل شيء بحرية، وأنشئ حسابك متى شئت دون أن تفقد ما أنجزته.", "Try everything freely and create your account whenever you like without losing what you've done."); },
  get Teacher() { return tx("جرّب متقن كمعلم، وأنشئ حسابك متى شئت دون أن تفقد ما أنجزته.", "Try Motqin as a teacher and create your account whenever you like without losing what you've done."); },
  get Mentor() { return tx("جرّب متقن كولي أمر أو مشرف، وأنشئ حسابك متى شئت دون أن تفقد ما أنجزته.", "Try Motqin as a parent or mentor and create your account whenever you like without losing what you've done."); },
};

// "Try without an account" — starts a guest session and treats its tokens
// exactly like a login's (same storage, same refresh flow). The sign-up
// page offers it as a student, a teacher or a parent; the type is kept so
// the account they make later is that type too.
export function useGuestLogin() {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (accountType: AccountType = "Student") => authService.signInAsGuest({ accountType }),

    onSuccess: (data, accountType = "Student") => {
      authStorage.setTokens(data.token, data.refreshToken);
      setAccountType(accountType);
      useGuestStore.getState().setRemaining(data.guest.remaining);
      useAuthGate.getState().close();
      queryClient.resetQueries();

      toast.success(tx("أهلاً بك في متقن!", "Welcome to Motqin!"), { description: WELCOME[accountType] });

      router.replace(authReturnPath.take() ?? "/");
    },

    onError: (error) => toastApiError(tx("تعذر بدء التجربة", "Couldn't start the trial"), error),
  });
}

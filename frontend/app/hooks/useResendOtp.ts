"use client";

import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { authService } from "../services/auth.services";
import { useAuthStore } from "../lib/auth.store";
import { otpErrorMessage, otpRetryAfterSeconds } from "../lib/otp-errors";
import { codeResultOf } from "../types/auth.types";
import { codeSentToast } from "../lib/sms-status";

// Reuses the phone login-request endpoint to resend an OTP — no dedicated
// resend endpoint needed, the backend treats it the same way and returns
// resendCooldownSeconds / resendsRemaining, which restart the countdown
// (120 after an SMS, 0 when none went out).
export function useResendOtp() {
  const setResendInfo = useAuthStore((state) => state.setResendInfo);

  return useMutation({
    mutationFn: authService.logInPhone,

    onSuccess: (data) => {
      const sms = codeResultOf(data);
      useAuthStore.getState().setSms(sms);
      setResendInfo(data.resendCooldownSeconds, data.resendsRemaining);
      toast.success(codeSentToast(sms, true));
    },

    onError: (error) => {
      // A 429 says how long to wait — restart the countdown from it.
      const retryAfter = otpRetryAfterSeconds(error);
      if (retryAfter) setResendInfo(retryAfter, useAuthStore.getState().resendsRemaining);

      toast.error(otpErrorMessage(error), {
        className: "!bg-red-200/80 dark:bg-red-500/20 ",
      });
    },
  });
}

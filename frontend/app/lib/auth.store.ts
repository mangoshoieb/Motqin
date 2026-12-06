import { create } from "zustand";
import type { SignupProfileFields, SmsResult } from "../types/auth.types";

// The «بياناتك» form as a Google sign-up sends it: kept between the form
// step and the phone step, since google/phone-verify needs it again.
export interface GoogleProfile extends SignupProfileFields {
  fullName: string;
}

interface AuthStore {
  // The number as it was sent ("+" + code + typed); the verify call must
  // send the same string.
  phoneNumber: string;
  // The same number in +E.164 form, to show (sms.to from the server).
  phoneDisplay: string;
  // Phone sign-up: the country the number belongs to, which «بياناتك» shows
  // locked, and whether the page already asked for the invite code (the
  // sign-up page does, sign-in doesn't).
  phoneCountry: number | null;
  inviterCodeAsked: boolean;
  username: string;
  // When the next code may be asked for (ms since epoch; 0 = now), from
  // resendCooldownSeconds in each answer or retryAfterSeconds of a 429.
  // A time rather than seconds, so every answer restarts the countdown,
  // even one with the same 120 as the last.
  resendAt: number;
  resendsRemaining: number;
  // The Google ID token of a sign-up that isn't finished: POST /auth/google
  // answered needsProfile or needsPhone. Memory only — it lasts about an
  // hour, and a reload sends the user back to the Google button.
  googleIdToken: string;
  // needsProfile on the first call: /google-phone opens on the form.
  googleNeedsProfile: boolean;
  // The name Google gave, to prefill the form.
  googleFullName: string;
  googleProfile: GoogleProfile | null;
  // The last code answer's sms: whether the SMS went out (only Egyptian
  // mobiles get one) and, while testing, the code shown on the page.
  sms: SmsResult | null;

  setPhoneData: (phoneNumber: string, username?: string) => void;
  setPhone: (phoneNumber: string) => void;
  setPhoneSignup: (signup: { country: number | null; inviterCodeAsked: boolean }) => void;
  setResendInfo: (resendCooldownSeconds: number, resendsRemaining: number) => void;
  setGoogleIdToken: (googleIdToken: string) => void;
  startGoogleSignup: (googleIdToken: string, needsProfile: boolean, fullName?: string) => void;
  setGoogleProfile: (profile: GoogleProfile | null) => void;
  // Keeps a code answer's sms: the number to show and the test-only box.
  setCodeSent: (phoneNumber: string, sms: SmsResult | null | undefined) => void;
  setSms: (sms: SmsResult | null | undefined) => void;

  clearPhoneData: () => void;
}

export const useAuthStore = create<AuthStore>((set) => ({
  phoneNumber: "",
  phoneDisplay: "",
  phoneCountry: null,
  inviterCodeAsked: false,
  username: "",
  resendAt: 0,
  resendsRemaining: 0,
  googleIdToken: "",
  googleNeedsProfile: false,
  googleFullName: "",
  googleProfile: null,
  sms: null,

  setPhoneData: (phoneNumber, username) =>
    set({
      phoneNumber,
      username,
    }),
  setPhone: (phoneNumber) =>
    set({
      phoneNumber,
    }),
  setPhoneSignup: ({ country, inviterCodeAsked }) => set({ phoneCountry: country, inviterCodeAsked }),
  setResendInfo: (resendCooldownSeconds, resendsRemaining) =>
    set({
      resendAt: Date.now() + Math.max(resendCooldownSeconds, 0) * 1000,
      resendsRemaining,
    }),
  setGoogleIdToken: (googleIdToken) =>
    set({
      googleIdToken,
    }),
  startGoogleSignup: (googleIdToken, needsProfile, fullName = "") =>
    set({
      googleIdToken,
      googleNeedsProfile: needsProfile,
      googleFullName: fullName,
      googleProfile: null,
      phoneNumber: "",
      phoneDisplay: "",
      sms: null,
    }),
  setGoogleProfile: (googleProfile) => set({ googleProfile }),
  setCodeSent: (phoneNumber, sms) =>
    set({ phoneNumber, phoneDisplay: sms?.to || phoneNumber, sms: sms ?? null }),
  setSms: (sms) => set({ sms: sms ?? null }),

  clearPhoneData: () =>
    set({
      phoneNumber: "",
      phoneDisplay: "",
      phoneCountry: null,
      inviterCodeAsked: false,
      username: "",
      resendAt: 0,
      resendsRemaining: 0,
      googleIdToken: "",
      googleNeedsProfile: false,
      googleFullName: "",
      googleProfile: null,
      sms: null,
    }),
}));

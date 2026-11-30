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
  resendCooldownSeconds: number;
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
  // Test only, until the SMS provider is connected: the unsent message.
  codeDebug: SmsResult | null;

  setPhoneData: (phoneNumber: string, username?: string) => void;
  setPhone: (phoneNumber: string) => void;
  setPhoneSignup: (signup: { country: number | null; inviterCodeAsked: boolean }) => void;
  setResendInfo: (resendCooldownSeconds: number, resendsRemaining: number) => void;
  setGoogleIdToken: (googleIdToken: string) => void;
  startGoogleSignup: (googleIdToken: string, needsProfile: boolean, fullName?: string) => void;
  setGoogleProfile: (profile: GoogleProfile | null) => void;
  // Keeps a code answer's sms: the number to show and the test-only box.
  setCodeSent: (phoneNumber: string, sms: SmsResult | null | undefined) => void;
  setCodeDebug: (sms: SmsResult | null | undefined) => void;

  clearPhoneData: () => void;
}

// Only kept while the server says it didn't send the message.
const unsent = (sms: SmsResult | null | undefined) => (sms && !sms.sent ? sms : null);

export const useAuthStore = create<AuthStore>((set) => ({
  phoneNumber: "",
  phoneDisplay: "",
  phoneCountry: null,
  inviterCodeAsked: false,
  username: "",
  resendCooldownSeconds: 0,
  resendsRemaining: 0,
  googleIdToken: "",
  googleNeedsProfile: false,
  googleFullName: "",
  googleProfile: null,
  codeDebug: null,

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
      resendCooldownSeconds,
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
      codeDebug: null,
    }),
  setGoogleProfile: (googleProfile) => set({ googleProfile }),
  setCodeSent: (phoneNumber, sms) =>
    set({ phoneNumber, phoneDisplay: sms?.to || phoneNumber, codeDebug: unsent(sms) }),
  setCodeDebug: (sms) => set({ codeDebug: unsent(sms) }),

  clearPhoneData: () =>
    set({
      phoneNumber: "",
      phoneDisplay: "",
      phoneCountry: null,
      inviterCodeAsked: false,
      username: "",
      resendCooldownSeconds: 0,
      resendsRemaining: 0,
      googleIdToken: "",
      googleNeedsProfile: false,
      googleFullName: "",
      googleProfile: null,
      codeDebug: null,
    }),
}));

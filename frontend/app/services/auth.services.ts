import { API_ROUTES } from "@/app/constants/planner.constants";
import axiosInstance from "../lib/axios";
import { apiData } from "../lib/api-envelope";
import {
  GoogleLoginRequest,
  GoogleLoginResponse,
  GooglePhoneRequest,
  GooglePhoneVerifyRequest,
  ChangePhoneConfirmResponse,
  GuestLoginRequest,
  GuestLoginResponse,
  OtpSentResponse,
  UpdateMeRequest,
} from "../types/auth.types";
import { authStorage } from "../lib/auth-storage";
import { withInviterCode } from "../lib/invite-code";
import { AccountType, withAccountType } from "../lib/account-type";

// Every request that can create an account carries the invite code and the
// account type kept from the sign-up page.
const withSignupExtras = <
  T extends { inviterCode?: string; accountType?: AccountType },
>(
  body: T,
): T => withAccountType(withInviterCode(body));

// const refreshToken = authStorage.getRefreshToken();

export const authService = {
  // Starts (or resumes) a no-account trial. The same X-Device-Id always
  // gets the same guest back, so reinstalling doesn't reset the trial.
  // accountType: a teacher or parent trial from the sign-up page. The guide
  // has no accountType on POST /auth/guest yet; the server ignores it today.
  async signInAsGuest(
    body: GuestLoginRequest = {},
  ): Promise<GuestLoginResponse> {
    const data = apiData<GuestLoginResponse>(
      (
        await axiosInstance.post(
          API_ROUTES.AUTH.GUEST,
          body.accountType && body.accountType !== "Student"
            ? { accountType: body.accountType }
            : {},
          { headers: { "X-Device-Id": authStorage.getDeviceId() } },
        )
      ).data,
    );

    return data;
  },

  async googleLogin(body: GoogleLoginRequest): Promise<GoogleLoginResponse> {
    const data = apiData<GoogleLoginResponse>(
      (await axiosInstance.post(API_ROUTES.AUTH.GOOGLE, withSignupExtras(body)))
        .data,
    );

    return data;
  },

  // Google sign-up, phone step: a code goes to this phone by SMS.
  async googlePhoneRequest(body: GooglePhoneRequest): Promise<OtpSentResponse> {
    const data = apiData<OtpSentResponse>(
      (await axiosInstance.post(API_ROUTES.AUTH.GOOGLE_PHONE_REQUEST, body))
        .data,
    );

    return data;
  },

  // Step 3: links Google to the account that owns the phone, or creates one
  // (upgrading the guest trial if the request carries a guest token).
  async googlePhoneVerify(
    body: GooglePhoneVerifyRequest,
  ): Promise<GoogleLoginResponse> {
    const data = apiData<GoogleLoginResponse>(
      (
        await axiosInstance.post(
          API_ROUTES.AUTH.GOOGLE_PHONE_VERIFY,
          withSignupExtras(body),
        )
      ).data,
    );

    return data;
  },
  async registerPhone(
    body: RegisterPhoneRequest,
  ): Promise<RegisterPhoneResponse> {
    const data = apiData<RegisterPhoneResponse>(
      (await axiosInstance.post(API_ROUTES.AUTH.REGISTER_PHONE, body)).data,
    );

    return data;
  },
  async logInPhone(body: LogInPhoneRequest): Promise<LogInPhoneResponse> {
    const data = apiData<LogInPhoneResponse>(
      (await axiosInstance.post(API_ROUTES.AUTH.LOGIN_PHONE, body)).data,
    );

    return data;
  },

  async verifyPhone(body: VerifyPhoneRequest): Promise<VerifyPhoneResponse> {
    const data = apiData<VerifyPhoneResponse>(
      (await axiosInstance.post(API_ROUTES.AUTH.VERIFY_PHONE, body)).data,
    );

    return data;
  },
  async completeProfile(
    body: CompleteProfileRequest,
  ): Promise<CompleteProfileResponse> {
    const data = apiData<CompleteProfileResponse>(
      (
        await axiosInstance.post(
          API_ROUTES.AUTH.COMPLETE_PROFILE,
          withSignupExtras(body),
        )
      ).data,
    );

    return data;
  },
  // Profile page: a code by SMS to the new number (also for an account
  // with no number yet).
  async changePhoneRequest(newPhoneNumber: string): Promise<OtpSentResponse> {
    const data = apiData<OtpSentResponse>(
      (
        await axiosInstance.post(API_ROUTES.AUTH.CHANGE_PHONE_REQUEST, {
          newPhoneNumber,
        })
      ).data,
    );
    return data;
  },

  // Saves the number; the answer carries a new token pair.
  async changePhoneConfirm(body: {
    newPhoneNumber: string;
    code: string;
  }): Promise<ChangePhoneConfirmResponse> {
    const data = apiData<ChangePhoneConfirmResponse>(
      (await axiosInstance.post(API_ROUTES.AUTH.CHANGE_PHONE_CONFIRM, body))
        .data,
    );
    return data;
  },

  async getCurrentUser(): Promise<CurrentUserResponse> {
    const data = apiData<CurrentUserResponse>(
      (await axiosInstance.get(API_ROUTES.USERS.CURRENT_USER)).data,
    );

    return data;
  },

  // PUT /users/me — a partial update: every field is optional and a field
  // left out is kept. Returns the whole updated profile (same shape as GET).
  async updateMe(payload: UpdateMeRequest): Promise<CurrentUserResponse> {
    const data = apiData<CurrentUserResponse>(
      (await axiosInstance.put(API_ROUTES.USERS.CURRENT_USER, payload)).data,
    );
    return data;
  },

  // PUT /users/me/language — the language the server writes its own texts
  // in (the SMS code, default plan titles, the Excel export). Guests too.
  async setLanguage(language: "ar" | "en"): Promise<void> {
    await axiosInstance.put(API_ROUTES.USERS.LANGUAGE, { language });
  },

  // POST /users/upload-photo — multipart with a single `Photo` part. The
  // backend stores the file and sets the user's photoUrl; GET /users/me
  // returns the new URL afterwards.
  async uploadProfilePhoto(file: File): Promise<void> {
    const form = new FormData();
    form.append("Photo", file);
    // Let the browser set the multipart boundary.
    await axiosInstance.post(API_ROUTES.USERS.UPLOAD_PHOTO, form, {
      headers: { "Content-Type": undefined },
    });
  },

  async logout(): Promise<{ message: string }> {
    const refreshToken = authStorage.getRefreshToken();

    const data = apiData<{ message: string }>(
      (
        await axiosInstance.post(API_ROUTES.AUTH.LOGOUT, {
          refreshToken,
        })
      ).data,
    );

    return data;
  },
};

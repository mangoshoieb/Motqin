import axiosInstance from "@/app/lib/axios";
import { apiData } from "@/app/lib/api-envelope";
import { API_ROUTES } from "@/app/constants/planner.constants";
import { QUESTION_API_ROUTES } from "@/app/constants/question.constants";
import {
  CountryLookupItem,
  ErrorCodeItem,
  LookupItem,
  SuccessCodeItem,
} from "@/app/types/lookup.types";
import {
  AssistantPermissionItem,
  PerformanceFlagsLookup,
} from "@/app/types/tracking-table.types";

// The lookup endpoints are open (no auth); the axios interceptor unwraps
// { success, data } to the list itself.
export const lookupsService = {
  async countries(): Promise<CountryLookupItem[]> {
    const data = apiData<CountryLookupItem[]>(
      (await axiosInstance.get(API_ROUTES.LOOKUPS.COUNTRIES)).data,
    );
    return Array.isArray(data) ? data : [];
  },

  async egyptianGovernorates(): Promise<LookupItem[]> {
    const data = apiData<LookupItem[]>(
      (await axiosInstance.get(API_ROUTES.LOOKUPS.EGYPTIAN_GOVERNORATES)).data,
    );
    return Array.isArray(data) ? data : [];
  },

  // The Arabic and English text for every error code the API sends.
  async errorCodes(): Promise<ErrorCodeItem[]> {
    const data = apiData<ErrorCodeItem[]>(
      (await axiosInstance.get(API_ROUTES.LOOKUPS.ERROR_CODES)).data,
    );
    return Array.isArray(data) ? data : [];
  },

  // The Arabic and English confirmation for every success code.
  async successCodes(): Promise<SuccessCodeItem[]> {
    const { data } = await axiosInstance.get<SuccessCodeItem[]>(API_ROUTES.LOOKUPS.SUCCESS_CODES);
    return Array.isArray(data) ? data : [];
  },

  // The 10 assistant permissions, in display order.
  async assistantPermissions(): Promise<AssistantPermissionItem[]> {
    const data = apiData<AssistantPermissionItem[]>(
      (await axiosInstance.get(API_ROUTES.LOOKUPS.ASSISTANT_PERMISSIONS)).data,
    );
    return Array.isArray(data) ? data : [];
  },

  async performanceFlags(): Promise<PerformanceFlagsLookup | null> {
    const data = apiData<PerformanceFlagsLookup>(
      (await axiosInstance.get(API_ROUTES.LOOKUPS.PERFORMANCE_FLAGS)).data,
    );
    return data && Array.isArray(data.flags) ? data : null;
  },

  // The blocker schedule's day picker, Saturday first.
  async weekDays(): Promise<LookupItem[]> {
    const data = apiData<LookupItem[]>(
      (await axiosInstance.get(API_ROUTES.LOOKUPS.WEEK_DAYS)).data,
    );
    return Array.isArray(data) ? data : [];
  },

  // The Language choices for AI question generation (0 = auto).
  async informationLanguages(): Promise<LookupItem[]> {
    const data = apiData<LookupItem[]>(
      (await axiosInstance.get(QUESTION_API_ROUTES.INFORMATION_LANGUAGES)).data,
    );
    return Array.isArray(data) ? data : [];
  },
};

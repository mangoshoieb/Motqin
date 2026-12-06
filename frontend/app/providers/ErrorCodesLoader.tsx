"use client";

import { useQuery } from "@tanstack/react-query";
import { lookupsService } from "@/app/services/lookups.service";
import { setErrorCatalogue, setSuccessCatalogue } from "@/app/lib/error-codes";

const DAY = 24 * 60 * 60 * 1000;

// Fetches the two code lists once per session (open endpoints) and hands
// them to getApiErrorMessage / toastSuccess. The app ships a copy, so a
// failure here only means last release's texts. Renders nothing.
export default function ErrorCodesLoader() {
  useQuery({
    queryKey: ["lookups", "error-codes"],
    queryFn: async () => {
      const items = await lookupsService.errorCodes();
      if (items.length) setErrorCatalogue(items);
      return items;
    },
    staleTime: DAY,
    gcTime: DAY,
    retry: 1,
  });
  useQuery({
    queryKey: ["lookups", "success-codes"],
    queryFn: async () => {
      const items = await lookupsService.successCodes();
      if (items.length) setSuccessCatalogue(items);
      return items;
    },
    staleTime: DAY,
    gcTime: DAY,
    retry: 1,
  });
  return null;
}

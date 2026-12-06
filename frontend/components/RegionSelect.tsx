"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { useEgyptianGovernorates } from "@/app/hooks/useLookups";
import { findLookupItem } from "@/app/types/lookup.types";
import { useI18n } from "@/app/hooks/useI18n";
import { lookupName } from "@/app/types/lookup.types";

interface RegionSelectProps {
  // The governorate the user is on. The API takes an integer, but what the
  // backend reports on the user is the enum name ("Cairo"), so both resolve.
  value?: number | string | null;
  onChange: (value: number) => void;
  error?: string;
  disabled?: boolean;
  // Optional control of the list, e.g. to open it as soon as Egypt is picked.
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/**
 * The 27 Egyptian governorates, from GET /lookups/egyptian-governorates —
 * the list the backend's own EgyptianGovernorate enum is built from, so the
 * number this sends back is always one it accepts.
 */
export default function RegionSelect({
  value,
  onChange,
  error,
  disabled,
  open,
  onOpenChange,
}: RegionSelectProps) {
  const { t } = useI18n();
  const { data: governorates, isPending, isError } = useEgyptianGovernorates();
  const unavailable = disabled || isPending || isError;

  const selected = findLookupItem(governorates, value);

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium">{t("المحافظة", "Governorate")}</label>

      <Select
        value={selected ? String(selected.value) : ""}
        onValueChange={(next) => onChange(Number(next))}
        disabled={unavailable}
        // While the list is still loading it stays shut and opens once ready.
        {...(open !== undefined && {
          open: open && !unavailable,
          onOpenChange: (next: boolean) => onOpenChange?.(next),
        })}
      >
        <SelectTrigger className=" h-12 w-full rounded-xl border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 text-start text-base shadow-none transition-all  hover:border-blue-400  focus:border-blue-500  focus:ring-2  focus:ring-blue-100 dark:focus:ring-blue-500/30  data-[placeholder]:text-gray-400 disabled:cursor-not-allowed disabled:opacity-50">
          {/* The label is passed in rather than left to the trigger: the
              items only exist while the list is open, so a value restored
              from the user's profile would otherwise show as its number. */}
          <SelectValue
            placeholder={
              isPending
                ? t("جاري تحميل المحافظات...", "Loading governorates...")
                : isError
                  ? t("تعذر تحميل المحافظات", "Couldn't load the governorates")
                  : t("اختر المحافظة", "Choose your governorate")
            }
          >
            {selected ? lookupName(selected) : null}
          </SelectValue>
        </SelectTrigger>

        <SelectContent
          side="bottom"
          align="start"
          sideOffset={8}
          className=" rounded-2xl border  border-gray-200 dark:border-zinc-800  bg-white/90 dark:bg-zinc-900/95 shadow-xl overflow-hidden z-50     data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=open]:zoom-in-95 data-[state=closed]:zoom-out-95 "
        >
          {governorates?.map((governorate) => (
            <SelectItem
              key={governorate.value}
              value={String(governorate.value)}
              hideIndicator
              className="cursor-pointer rounded-lg text-start py-3 px-3 transition-colors focus:bg-blue-50 dark:focus:bg-blue-500/10 focus:text-blue-700 dark:focus:text-blue-300 data-[selected]:bg-blue-100 data-[selected]:font-semibold data-[selected]:text-blue-700 dark:data-[selected]:bg-blue-500/20 dark:data-[selected]:text-blue-300"
            >
              {lookupName(governorate)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {error && <p className="text-sm text-red-500 dark:text-red-400">{error}</p>}
    </div>
  );
}

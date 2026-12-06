"use client";

import { useId } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCountries } from "@/app/hooks/useLookups";
import { cleanPhoneInput, EGYPT_DIAL_CODE, PhoneValue } from "@/app/lib/phone";
import { cn } from "@/app/lib/utils";
import { useI18n } from "@/app/hooks/useI18n";
import { lookupName } from "@/app/types/lookup.types";

// 🇪🇬 from "EG". Windows shows the two letters instead, which reads fine.
const flagOf = (code?: string | null) =>
  code && /^[A-Za-z]{2}$/.test(code)
    ? String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65))
    : "";

interface PhoneFieldProps {
  label?: string;
  value: PhoneValue;
  onChange: (value: PhoneValue) => void;
  error?: string;
  disabled?: boolean;
  autoFocus?: boolean;
}

/**
 * A mobile number with its country code. The codes come from
 * GET /lookups/countries (dialCode), in the order the server sends them —
 * Egypt first. Turn the value into what the API takes with phoneForApi
 * (app/lib/phone.ts).
 */
export default function PhoneField({
  label,
  value,
  onChange,
  error,
  disabled,
  autoFocus,
}: PhoneFieldProps) {
  const { t } = useI18n();
  const { data: countries } = useCountries();
  // Several countries share +1 (and the list may grow), so the picker keys
  // on the country while the value keeps only its code.
  const withCodes = (countries ?? []).filter((c) => typeof c.dialCode === "number" && c.dialCode > 0);
  const selected =
    withCodes.find((c) => c.dialCode === value.dialCode && c.value === value.countryValue) ??
    withCodes.find((c) => c.dialCode === value.dialCode);

  // The picked country's own example (phoneExample from the lookup).
  const placeholder =
    selected?.phoneExample || (value.dialCode === EGYPT_DIAL_CODE ? "01001234567" : t("رقم الموبايل", "Mobile number"));
  const inputId = useId();

  return (
    <div className="w-full space-y-1.5">
      {/* One outlined box, the label sitting on its top border: the dial
          code (opens the country list), a divider, then the number. */}
      <div
        className={cn(
          "relative mt-3 flex h-14 items-center rounded-2xl border bg-white transition dark:bg-zinc-900",
          error
            ? "border-red-400 dark:border-red-500/60"
            : "border-gray-300 focus-within:border-blue-600 dark:border-zinc-700 dark:focus-within:border-blue-500",
          disabled && "opacity-60",
        )}
      >
        <label
          htmlFor={inputId}
          className={cn(
            "absolute -top-2.5 start-4 bg-white px-1.5 text-xs font-semibold tracking-wide dark:bg-zinc-900",
            error ? "text-red-500 dark:text-red-400" : "text-gray-500 dark:text-zinc-400",
          )}
        >
          {label ?? t("رقم الهاتف", "Phone number")}
        </label>

        <div dir="ltr" className="flex h-full w-full items-center">
          <Select
            value={selected ? String(selected.value) : ""}
            onValueChange={(next) => {
              const country = withCodes.find((c) => String(c.value) === next);
              if (country?.dialCode) onChange({ ...value, dialCode: country.dialCode, countryValue: country.value });
            }}
            disabled={disabled || !withCodes.length}
          >
            <SelectTrigger
              aria-label={t("رمز الدولة", "Country code")}
              title={selected ? lookupName(selected) : undefined}
              className="h-full shrink-0 gap-1 rounded-none rounded-e-2xl border-0 bg-transparent pe-4 ps-2 text-base font-semibold text-gray-900 shadow-none ring-0 focus:ring-0 focus-visible:ring-0 dark:bg-transparent dark:text-zinc-100"
            >
              <SelectValue>
                <span dir="ltr">+{value.dialCode}</span>
              </SelectValue>
            </SelectTrigger>
            <SelectContent
              side="bottom"
              align="start"
              alignItemWithTrigger={false}
              className="w-72 max-h-80 rounded-2xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
            >
              {withCodes.map((country) => (
                <SelectItem
                  key={country.value}
                  value={String(country.value)}
                  hideIndicator
                  className="cursor-pointer rounded-lg py-2.5 px-3 focus:bg-blue-50 dark:focus:bg-blue-500/10 data-[selected]:bg-blue-100 data-[selected]:font-semibold data-[selected]:text-blue-700 dark:data-[selected]:bg-blue-500/20 dark:data-[selected]:text-blue-300"
                >
                  <span className="flex w-full items-center gap-2">
                    <span>{flagOf(country.code)}</span>
                    <span className="flex-1 text-start">{lookupName(country)}</span>
                    <span dir="ltr" className="text-xs text-gray-500 dark:text-zinc-400">
                      +{country.dialCode}
                    </span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <span aria-hidden className="h-7 w-px shrink-0 bg-gray-300 dark:bg-zinc-700" />

          <input
            id={inputId}
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            autoFocus={autoFocus}
            disabled={disabled}
            placeholder={placeholder}
            value={value.number}
            // Only digits and a leading "+" (a number typed with its own code).
            onChange={(event) => onChange({ ...value, number: cleanPhoneInput(event.target.value) })}
            aria-invalid={!!error}
            className="h-full min-w-0 flex-1 rounded-s-2xl bg-transparent px-3 text-base text-gray-900 outline-none placeholder:text-gray-400 dark:text-zinc-100 dark:placeholder:text-zinc-500"
          />
        </div>
      </div>

      {error && <p className="text-sm text-red-500 dark:text-red-400">{error}</p>}
    </div>
  );
}

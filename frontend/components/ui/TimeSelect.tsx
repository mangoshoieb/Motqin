"use client";

import { useState } from "react";
import { cn } from "@/app/lib/utils";
import { useI18n } from "@/app/hooks/useI18n";

type Period = "AM" | "PM";

interface TimeSelectProps {
  value: string; // "HH:mm" (24-hour) or "" while unset
  onChange: (value: string) => void;
  // What the AM/PM part starts on before the student picks a time — the
  // native time input leaves it blank, so a typed "12:00" stayed invalid.
  defaultPeriod?: Period;
  invalid?: boolean;
  ariaLabel?: string;
  className?: string;
}

const pad = (value: number) => String(value).padStart(2, "0");

// "23:05" → { hour: 11, minute: 5, period: "PM" }
const parse = (value: string) => {
  const match = /^(\d{1,2}):(\d{2})/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  const minute = Number(match[2]);
  if (hours > 23 || minute > 59) return null;
  return {
    hour: hours % 12 === 0 ? 12 : hours % 12,
    minute,
    period: (hours >= 12 ? "PM" : "AM") as Period,
  };
};

const toValue = (hour: number, minute: number, period: Period) => {
  const hours = (hour % 12) + (period === "PM" ? 12 : 0);
  return `${pad(hours)}:${pad(minute)}`;
};

const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTE_STEPS = Array.from({ length: 12 }, (_, i) => i * 5);

const selectClass =
  "appearance-none bg-transparent py-2 text-center text-sm tabular-nums text-zinc-900 outline-none dark:text-zinc-100";

/**
 * A 12-hour time picker made of three small selects (hour, minute, ص/م).
 * Unlike <input type="time">, the AM/PM part has a value from the start
 * (defaultPeriod), and the time is reported as soon as hour and minute are
 * picked.
 */
export function TimeSelect({
  value,
  onChange,
  defaultPeriod = "AM",
  invalid = false,
  ariaLabel,
  className,
}: TimeSelectProps) {
  const { t } = useI18n();
  const parsed = parse(value);
  // What's picked so far — kept locally so a half-picked time (hour but no
  // minute yet) isn't lost while `value` is still empty.
  const [hour, setHour] = useState<number | null>(parsed?.hour ?? null);
  const [minute, setMinute] = useState<number | null>(parsed?.minute ?? null);
  const [period, setPeriod] = useState<Period>(parsed?.period ?? defaultPeriod);

  // Follow the value when it changes from outside (loaded, reset).
  const [seenValue, setSeenValue] = useState(value);
  if (value !== seenValue) {
    setSeenValue(value);
    const next = parse(value);
    if (next) {
      setHour(next.hour);
      setMinute(next.minute);
      setPeriod(next.period);
    } else if (!value) {
      setHour(null);
      setMinute(null);
      setPeriod(defaultPeriod);
    }
  }

  const update = (nextHour: number | null, nextMinute: number | null, nextPeriod: Period) => {
    setHour(nextHour);
    setMinute(nextMinute);
    setPeriod(nextPeriod);
    if (nextHour !== null && nextMinute !== null) {
      const next = toValue(nextHour, nextMinute, nextPeriod);
      setSeenValue(next);
      onChange(next);
    }
  };

  // A saved time off the 5-minute grid still shows.
  const minutes = minute !== null && !MINUTE_STEPS.includes(minute) ? [...MINUTE_STEPS, minute].sort((a, b) => a - b) : MINUTE_STEPS;

  return (
    <div
      dir="ltr"
      role="group"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex items-center gap-0.5 rounded-lg border bg-white px-2 transition focus-within:border-blue-400 dark:bg-zinc-800 dark:focus-within:border-blue-500",
        invalid ? "border-red-400 dark:border-red-500" : "border-zinc-200 dark:border-zinc-700",
        className,
      )}
    >
      <select
        aria-label={t("الساعة", "Hour")}
        value={hour ?? ""}
        onChange={(event) => update(event.target.value ? Number(event.target.value) : null, minute, period)}
        className={cn(selectClass, "w-8")}
      >
        <option value="" disabled>
          --
        </option>
        {HOURS.map((h) => (
          <option key={h} value={h}>
            {pad(h)}
          </option>
        ))}
      </select>
      <span className="text-sm text-zinc-400">:</span>
      <select
        aria-label={t("الدقائق", "Minutes")}
        value={minute ?? ""}
        onChange={(event) => update(hour, event.target.value ? Number(event.target.value) : null, period)}
        className={cn(selectClass, "w-8")}
      >
        <option value="" disabled>
          --
        </option>
        {minutes.map((m) => (
          <option key={m} value={m}>
            {pad(m)}
          </option>
        ))}
      </select>
      <select
        aria-label={t("صباحًا أو مساءً", "AM or PM")}
        value={period}
        onChange={(event) => update(hour, minute, event.target.value as Period)}
        className={cn(selectClass, "ms-1 w-9 font-semibold text-blue-700 dark:text-blue-300")}
      >
        <option value="AM">{t("ص", "AM")}</option>
        <option value="PM">{t("م", "PM")}</option>
      </select>
    </div>
  );
}

/** Minutes of sleep from `start` to `end` ("HH:mm"), across midnight. */
export const sleepMinutes = (start: string, end: string) => {
  const a = parse(start);
  const b = parse(end);
  if (!a || !b) return null;
  const toMinutes = (t: { hour: number; minute: number; period: Period }) =>
    ((t.hour % 12) + (t.period === "PM" ? 12 : 0)) * 60 + t.minute;
  return (toMinutes(b) - toMinutes(a) + 24 * 60) % (24 * 60);
};

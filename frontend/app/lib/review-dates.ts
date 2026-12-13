// Review dates come from the spaced-repetition API in UTC (sometimes without
// a "Z"). The backend now reads days in the student's country, so the site
// shows and compares them as local days too.

import { parseServerDate } from "./session-clock";
import { dateOnly } from "./study-plan";
import { tx, dateFormat } from "@/app/lib/i18n";

// The review's calendar day in the student's local time, YYYY-MM-DD.
export const localDayOf = (serverDate: string): string => {
  const time = parseServerDate(serverDate);
  return time === null ? serverDate.slice(0, 10) : dateOnly(new Date(time));
};

const dayFormatter = dateFormat("ar-EG-u-nu-latn", {
  weekday: "long",
  day: "numeric",
  month: "long",
});

// "الخميس، 12 نوفمبر" — for a UTC date from the API.
export const formatReviewDate = (serverDate: string): string => {
  const time = parseServerDate(serverDate);
  return time === null ? serverDate.slice(0, 10) : dayFormatter.format(new Date(time));
};

// "يوم واحد / يومين / 3 أيام / 12 يومًا"
export const daysPhrase = (n: number): string =>
  tx(
    n === 1 ? "يوم واحد" : n === 2 ? "يومين" : n <= 10 ? `${n} أيام` : `${n} يومًا`,
    n === 1 ? "1 day" : `${n} days`,
  );

// "معلومة واحدة / معلومتان / 3 معلومات / 12 معلومة" — the unit the student
// studies; each comes with questions to help memorise it.
export const informationPhrase = (n: number): string =>
  tx(
    n === 1 ? "معلومة واحدة" : n === 2 ? "معلومتان" : n <= 10 ? `${n} معلومات` : `${n} معلومة`,
    n === 1 ? "1 point" : `${n} points`,
  );

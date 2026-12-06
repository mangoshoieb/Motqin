import { tx, isEnglish } from "@/app/lib/i18n";
// Arabic duration label from minutes: "45 دقيقة", "ساعة", "ساعتان و 30 دقيقة",
// "3 ساعات و 5 دقائق" — with the dual/plural forms the numbers call for.
const hoursLabel = (hours: number) => {
  if (isEnglish()) return hours === 1 ? "1 hour" : `${hours} hours`;
  if (hours === 1) return "ساعة"; // i18n-ok
  if (hours === 2) return "ساعتان"; // i18n-ok
  if (hours <= 10) return `${hours} ساعات`; // i18n-ok
  return `${hours} ساعة`; // i18n-ok
};

const minutesLabel = (minutes: number) => {
  if (isEnglish()) return minutes === 1 ? "1 minute" : `${minutes} minutes`;
  if (minutes === 1) return "دقيقة"; // i18n-ok
  if (minutes === 2) return "دقيقتان"; // i18n-ok
  if (minutes <= 10) return `${minutes} دقائق`; // i18n-ok
  return `${minutes} دقيقة`; // i18n-ok
};

export const formatMinutes = (totalMinutes: number) => {
  const minutes = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return rest === 0 ? tx("0 دقيقة", "0 minutes") : minutesLabel(rest);
  if (rest === 0) return hoursLabel(hours);
  return tx(`${hoursLabel(hours)} و ${minutesLabel(rest)}`, `${hoursLabel(hours)} ${minutesLabel(rest)}`);
};

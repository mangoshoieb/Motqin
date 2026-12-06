import { TaskPriority } from "../types/planner.types";
import { type Bilingual, tx } from "@/app/lib/i18n";

export const goalPriorityOptions: { value: TaskPriority; label: string }[] = [
  { value: "low", get label() { return tx("منخفضة", "Low"); } },
  { value: "medium", get label() { return tx("متوسطة", "Medium"); } },
  { value: "high", get label() { return tx("عالية", "High"); } },
];

// Generic weekday order used when planning next week's goals — not tied to
// the current week's dated PlannerDay entries, since next week's dates
// aren't known/rendered on this page.
const WEEKDAYS: Bilingual[] = [
  { ar: "الأحد", en: "Sunday" },
  { ar: "الاثنين", en: "Monday" },
  { ar: "الثلاثاء", en: "Tuesday" },
  { ar: "الأربعاء", en: "Wednesday" },
  { ar: "الخميس", en: "Thursday" },
  { ar: "الجمعة", en: "Friday" },
  { ar: "السبت", en: "Saturday" },
];
// Read at render, so the names follow the language toggle.
export const WEEKDAY_NAMES: readonly string[] = new Proxy([] as string[], {
  get: (_, key) => {
    const names = WEEKDAYS.map((day) => tx(day));
    const value = Reflect.get(names, key);
    return typeof value === "function" ? value.bind(names) : value;
  },
});

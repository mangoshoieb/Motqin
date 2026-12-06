import { tx } from "@/app/lib/i18n";
// Backend enums (see Swagger GradeLevel / EducationalStage).
export const GRADE_LEVEL_OPTIONS: { value: number; label: string }[] = [
  { value: 1, get label() { return tx("الصف الأول", "Grade 1"); } },
  { value: 2, get label() { return tx("الصف الثاني", "Grade 2"); } },
  { value: 3, get label() { return tx("الصف الثالث", "Grade 3"); } },
  { value: 4, get label() { return tx("الصف الرابع", "Grade 4"); } },
  { value: 5, get label() { return tx("الصف الخامس", "Grade 5"); } },
  { value: 6, get label() { return tx("الصف السادس", "Grade 6"); } },
];

export const EDUCATIONAL_STAGE_LABELS: Record<number, string> = {
  get 1() { return tx("ابتدائي", "Primary"); },
  get 2() { return tx("إعدادي", "Preparatory"); },
  get 3() { return tx("ثانوي", "Secondary"); },
  get 4() { return tx("جامعي", "University"); },
  get 5() { return tx("خريج", "Graduate"); },
};

// Graduates (stage 5) have no grade.
export const GRADUATE_STAGE = 5;

export const EDUCATIONAL_STAGE_OPTIONS = Object.keys(EDUCATIONAL_STAGE_LABELS).map((value) => ({
  value: Number(value),
  get label() {
    return EDUCATIONAL_STAGE_LABELS[Number(value)];
  },
}));

export const gradeLevelLabel = (value?: number | null) =>
  GRADE_LEVEL_OPTIONS.find((o) => o.value === value)?.label ?? (value ? String(value) : "—");

export const educationalStageLabel = (value?: number | null) =>
  (value && EDUCATIONAL_STAGE_LABELS[value]) || (value ? String(value) : "—");

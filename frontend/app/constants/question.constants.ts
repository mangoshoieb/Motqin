import type { Bilingual } from "@/app/lib/i18n";
import { tx } from "@/app/lib/i18n";

// Question categories are fixed per the product spec. Since Dec 2026 the API
// takes only the keys (basics / important / extra); the Arabic names it used
// before are no longer accepted. toCategoryKey reads either, for answers and
// links made before the change.
export const QUESTION_CATEGORIES = [
  { value: "basics", legacy: "أساسيات", names: { ar: "أساسي", en: "Basic" } }, // i18n-ok: legacy
  { value: "extra", legacy: "معلومات إضافية", names: { ar: "إضافية", en: "Extra" } }, // i18n-ok
  { value: "important", legacy: "معلومات مهمة", names: { ar: "متقدم", en: "Advanced" } }, // i18n-ok
].map((category) => ({
  ...category,
  // The tab name in the interface language.
  get label() {
    return tx(category.names);
  },
})) as readonly {
  value: "basics" | "extra" | "important";
  legacy: string;
  names: Bilingual;
  readonly label: string;
}[];

export type QuestionCategoryValue = "basics" | "extra" | "important";

export const isQuestionCategory = (value: unknown): value is QuestionCategoryValue =>
  QUESTION_CATEGORIES.some((category) => category.value === value);

/** The key for a category given as a key or as its old Arabic name. */
export const toCategoryKey = (value: string | null | undefined): QuestionCategoryValue | undefined => {
  const trimmed = (value ?? "").trim();
  return QUESTION_CATEGORIES.find((c) => c.value === trimmed || c.legacy === trimmed)?.value;
};

// Question endpoints added with student-owned lessons. Kept here rather
// than in API_ROUTES while planner.constants.ts has unrelated work in
// progress — move them over with the rest when convenient.
export const QUESTION_API_ROUTES = {
  // A lesson's questions in one category: the system ones plus the ones
  // this student added. Query: category (key), lessonId.
  CUSTOMIZED_BY_CATEGORY_AND_LESSON: "/questions/customized-by-category-and-lesson",
  // What a quiz session starts with: the questions not yet finished in the
  // current repetition, in display order, one batch (BatchSize, default 6).
  // Query: LessonId, Category; BatchSize / Gap / Graduate are optional.
  // An empty list means the repetition is done.
  SESSION_QUESTIONS: "/questions/session-questions",
  // Ignoring a system question for this student only, and undoing it.
  // Body { questionId } (the informationID).
  DELETE_FOR_USER: "/questions/delete-for-user",
  RESTORE_FOR_USER: "/questions/restore-for-user",
  // The questions this student ignored in one lesson + category — same row
  // shape as the customized list. Query: lessonId, category.
  IGNORED: "/questions/ignored",
  // multipart: Pdf (required), Notes, Language (QuestionLanguage). Answers
  // with the generated questions; nothing is saved server-side.
  FILL_QUESTIONS_FROM_PDF: "/ai/fill-questions-from-pdf",
  // multipart: image. The AI reads a photo (of a page, a question…) and
  // fills in a question's fields; like the PDF one, nothing is saved.
  FILL_QUESTION_FROM_IMAGE: "/ai/fill-question",
  // A point the student added: PUT edits it (multipart, full replace),
  // DELETE removes it. Not theirs → 404.
  USER_QUESTION: "/questions/user-question",
  // The Language choices above, with Arabic labels.
  INFORMATION_LANGUAGES: "/lookups/information-languages",
} as const;

// QuestionLanguage — 0 lets the AI answer in the PDF's own language.
export const AUTO_QUESTION_LANGUAGE = 0;

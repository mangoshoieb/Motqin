// The editable form of one question — what the add-question popup and each
// card on the AI review page hold while the student works on it, before it
// becomes an AddUserQuestionInput.

import {
  QUESTION_CATEGORIES,
  toCategoryKey,
  type QuestionCategoryValue,
} from "../constants/question.constants";
import { base64ToJpegFile } from "./image";
import { tx } from "@/app/lib/i18n";

export const MIN_OPTIONS = 2;

export interface QuestionDraft {
  category: QuestionCategoryValue;
  title: string;
  description: string;
  explanation: string;
  image: File | null;
  audio: File | null;
  // Edit only: the saved files' links. null once the student removes them.
  existingImageUrl?: string | null;
  existingAudioUrl?: string | null;
  mcqText: string;
  options: string[];
  // Index into `options`; the answer is sent as that option's text.
  correctIndex: number | null;
  // The fill-in-the-blank card is optional and sits behind a toggle.
  withFib: boolean;
  fibText: string;
  correctTexts: string[];
  caseSensitive: boolean;
}

export const emptyQuestionDraft = (category: QuestionCategoryValue): QuestionDraft => ({
  category,
  title: "",
  description: "",
  explanation: "",
  image: null,
  audio: null,
  mcqText: "",
  options: ["", "", "", ""],
  correctIndex: null,
  withFib: false,
  fibText: "",
  correctTexts: [""],
  caseSensitive: false,
});

/** A saved point as an editable draft (the edit popup). */
export function informationToDraft(item: LessonInformation): QuestionDraft {
  const options = [...(item.mcqCard?.options ?? [])];
  while (options.length < MIN_OPTIONS) options.push("");
  const correct = item.mcqCard?.correctAnswer?.trim();
  const correctIndex = correct ? options.findIndex((o) => o.trim() === correct) : -1;
  const correctTexts = (item.fibCard?.correctText ?? []).filter((text) => text?.trim());

  return {
    category:
      toCategoryKey(item.informationCategoryKey ?? item.informationCategory) ??
      QUESTION_CATEGORIES[0].value,
    title: item.title ?? item.infoCard?.title ?? "",
    description: item.description ?? "",
    explanation: item.infoCard?.explanation ?? "",
    image: null,
    audio: null,
    existingImageUrl: item.infoCard?.imageUrl ?? null,
    existingAudioUrl: item.infoCard?.audioUrl ?? null,
    mcqText: item.mcqCard?.text ?? "",
    options,
    correctIndex: correctIndex >= 0 ? correctIndex : null,
    withFib: !!item.fibCard?.text?.trim(),
    fibText: item.fibCard?.text ?? "",
    correctTexts: correctTexts.length ? correctTexts : [""],
    // → the read answer doesn't send it (backend gap), so it starts off
    caseSensitive: false,
  };
}

export type QuestionDraftErrors = Partial<
  Record<"description" | "explanation" | "mcqText" | "options" | "fibText" | "correctTexts", string>
>;

const filled = (values: string[]) => values.map((v) => v.trim()).filter(Boolean);

export function validateQuestionDraft(draft: QuestionDraft): QuestionDraftErrors {
  const errors: QuestionDraftErrors = {};
  const options = filled(draft.options);
  const correct = draft.correctIndex !== null ? draft.options[draft.correctIndex]?.trim() : "";

  if (!draft.description.trim()) errors.description = tx("الوصف مطلوب.", "The description is required.");
  if (!draft.explanation.trim()) errors.explanation = tx("الشرح مطلوب.", "The explanation is required.");
  if (!draft.mcqText.trim()) errors.mcqText = tx("نص السؤال مطلوب.", "The question text is required.");

  if (options.length < MIN_OPTIONS) errors.options = tx("أضف خيارين على الأقل.", "Add at least two options.");
  else if (new Set(options).size !== options.length) errors.options = tx("لا يمكن تكرار نفس الخيار.", "The same option can't be repeated.");
  else if (!correct) errors.options = tx("اختر الإجابة الصحيحة بالضغط على الدائرة بجانبها.", "Choose the correct answer by clicking the circle next to it.");

  if (draft.withFib) {
    if (!draft.fibText.trim()) errors.fibText = tx("نص سؤال أكمل الفراغ مطلوب.", "The fill-in-the-blank text is required.");
    if (filled(draft.correctTexts).length === 0)
      errors.correctTexts = tx("أضف إجابة مقبولة واحدة على الأقل.", "Add at least one accepted answer.");
  }

  return errors;
}

export const hasDraftErrors = (errors: QuestionDraftErrors) => Object.keys(errors).length > 0;

export function questionDraftToInput(
  draft: QuestionDraft,
  lessonId: number,
  displayOrder: number
): AddUserQuestionInput {
  return {
    lessonID: lessonId,
    questionCategory: draft.category,
    displayOrder,
    title: draft.title.trim() || undefined,
    description: draft.description.trim(),
    explanation: draft.explanation.trim(),
    image: draft.image,
    audio: draft.audio,
    mcqText: draft.mcqText.trim(),
    answerOptions: filled(draft.options),
    correctAnswer: draft.correctIndex !== null ? draft.options[draft.correctIndex].trim() : "",
    ...(draft.withFib && {
      fibText: draft.fibText.trim(),
      correctText: filled(draft.correctTexts),
      caseSensitive: draft.caseSensitive,
    }),
  };
}

/** The edit request: the same fields, plus which saved files to remove. */
export function questionDraftToUpdateInput(
  draft: QuestionDraft,
  lessonId: number,
  displayOrder: number
): UpdateUserQuestionInput {
  return {
    ...questionDraftToInput(draft, lessonId, displayOrder),
    // → no new file and the old one removed
    removeImage: !draft.image && !draft.existingImageUrl,
    removeAudio: !draft.audio && !draft.existingAudioUrl,
  };
}

// One question as POST /ai/fill-questions-from-pdf returns it — the same
// fields as a regular question, plus where in the PDF it came from. Any of
// them may be missing or null; a missing one just leaves its field empty.
export interface AiGeneratedQuestion {
  // basics / important / extra (GeneratedPdfQuestionDto.QuestionCategoryKey).
  questionCategoryKey?: string | null;
  // Old name, read only as a fallback.
  questionCategory?: string | null;
  displayOrder?: number | null;
  title?: string | null;
  description?: string | null;
  explanation?: string | null;
  mcqText?: string | null;
  answerOptions?: string[] | null;
  correctAnswer?: string | null;
  fibText?: string | null;
  correctText?: string[] | null;
  caseSensitive?: boolean | null;
  pageNumber?: number | null;
  region?: number | null;
  imageBase64?: string | null;
}

/**
 * The questions in POST /ai/fill-question's `data`.
 * → the backend sends `{ question, fileName }` (one point per photo)
 * → a list or `{ questions }` still read, just in case
 */
export function readImageAnswer(data: unknown): AiGeneratedQuestion[] {
  if (Array.isArray(data)) return data as AiGeneratedQuestion[];
  if (!data || typeof data !== "object") return [];
  const record = data as Record<string, unknown>;
  if (record.question && typeof record.question === "object") {
    return [record.question as AiGeneratedQuestion];
  }
  if (Array.isArray(record.questions)) return record.questions as AiGeneratedQuestion[];
  // → a bare question object
  return "mcqText" in record || "title" in record ? [record as AiGeneratedQuestion] : [];
}

export async function aiQuestionToDraft(
  question: AiGeneratedQuestion,
  index: number
): Promise<QuestionDraft> {
  const options = (question.answerOptions ?? []).map((o) => o ?? "");
  while (options.length < MIN_OPTIONS) options.push("");
  const correct = question.correctAnswer?.trim();
  const correctIndex = correct ? options.findIndex((o) => o.trim() === correct) : -1;

  const correctTexts = (question.correctText ?? []).filter((t) => t?.trim());
  const withFib = !!question.fibText?.trim() || correctTexts.length > 0;

  let image: File | null = null;
  if (question.imageBase64) {
    // A broken image shouldn't cost the student the whole question.
    image = await base64ToJpegFile(question.imageBase64, `question-${index + 1}.jpg`).catch(
      () => null
    );
  }

  return {
    category:
      toCategoryKey(question.questionCategoryKey ?? question.questionCategory) ??
      QUESTION_CATEGORIES[0].value,
    title: question.title ?? "",
    description: question.description ?? "",
    explanation: question.explanation ?? "",
    image,
    audio: null,
    mcqText: question.mcqText ?? "",
    options,
    correctIndex: correctIndex >= 0 ? correctIndex : null,
    withFib,
    fibText: question.fibText ?? "",
    correctTexts: correctTexts.length ? correctTexts : [""],
    caseSensitive: !!question.caseSensitive,
  };
}

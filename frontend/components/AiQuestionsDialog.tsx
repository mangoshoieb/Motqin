"use client";

import { useState, type DragEvent } from "react";
import { toast } from "sonner";
import { Crop, ImageIcon, Sparkles, UploadCloud, X } from "lucide-react";
import { useGenerateQuestionFromImage } from "@/app/hooks/useAddQuestion";
import type { QuestionDraft } from "@/app/lib/question-draft";
import { getApiErrorMessage, isAuthGateError } from "@/app/lib/api-error";
import { cn } from "@/app/lib/utils";
import { useI18n } from "@/app/hooks/useI18n";
import { PhotoFocusEditor } from "@/components/PhotoFocusEditor";

// A photo the AI reads (a textbook page, a worksheet question…).
const ACCEPT = "image/*";
const isAccepted = (file: File) => file.type.startsWith("image/");

export interface GeneratedQuestion {
  draft: QuestionDraft;
  pageNumber: number | null;
  displayOrder: number | null;
}

interface AiQuestionsDialogProps {
  // The question(s) the AI filled in — not saved yet; the page lets the
  // student check them first.
  onGenerated: (generated: GeneratedQuestion[]) => void;
  onCancel: () => void;
}

// Sends a photo to POST /ai/fill-question and hands back what the AI filled
// in. Nothing is saved here.
export const AiQuestionsDialog = ({ onGenerated, onCancel }: AiQuestionsDialogProps) => {
  const { t } = useI18n();
  const generate = useGenerateQuestionFromImage();
  const [file, setFile] = useState<File | null>(null);
  // The photo in the focus editor (crop + pen) before it's used.
  const [focusing, setFocusing] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const pickFile = (picked: File | null | undefined) => {
    if (!picked) return;
    if (!isAccepted(picked)) {
      toast.error(t("الملف غير مدعوم. اختر صورة.", "This file isn't supported. Choose an image."));
      return;
    }
    // → the focus editor first; its result becomes the file
    setFocusing(picked);
  };

  const handleDrop = (event: DragEvent) => {
    event.preventDefault();
    setIsDragging(false);
    pickFile(event.dataTransfer.files?.[0]);
  };

  const handleGenerate = () => {
    if (!file || generate.isPending) return;
    generate.mutate(file, {
      onSuccess: (generated) => {
        if (generated.length === 0) {
          toast.error(t("لم نتمكن من استخراج معلومة من هذه الصورة. جرّب صورة أوضح.", "We couldn't extract a point from this image. Try a clearer one."));
          return;
        }
        onGenerated(generated);
      },
      // A guest/plan wall: the signup popup takes over, so step aside.
      onError: (error) =>
        isAuthGateError(error) ? onCancel() : toast.error(getApiErrorMessage(error)),
    });
  };

  // While generating, closing the popup would hide the progress but not
  // stop the request — keep it open until the answer comes back.
  const close = () => {
    if (!generate.isPending) onCancel();
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
      onClick={close}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.key === "Escape" && close()}
        className={cn(
          "w-full overflow-hidden rounded-3xl border border-indigo-100 bg-gradient-to-br from-indigo-50 via-white to-blue-50 shadow-xl shadow-indigo-500/10 dark:border-indigo-900/50 dark:from-indigo-950/40 dark:via-zinc-900 dark:to-blue-950/40",
          focusing ? "max-w-2xl" : "max-w-md"
        )}
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-6">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-gradient-to-l from-indigo-600 dark:from-indigo-800 to-blue-400 dark:to-blue-600 text-white shadow-lg shadow-indigo-500/30">
              <Sparkles className={cn("size-5", generate.isPending && "animate-pulse")} />
            </span>
            <div>
              <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
                {t("إضافة معلومة من صورة", "Add a point from an image")}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {t("ارفع صورة وسيستخرج الذكاء الاصطناعي المعلومة وأسئلتها، ثم تراجعها قبل الحفظ.", "Upload an image and AI extracts the point and its questions; you review them before saving.")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={close}
            disabled={generate.isPending}
            aria-label={t("إغلاق", "Close")}
            className="rounded-full p-1.5 text-zinc-400 transition hover:bg-white/70 hover:text-zinc-700 disabled:opacity-40 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="px-6 py-5">
          {focusing ? (
            <PhotoFocusEditor
              file={focusing}
              onDone={(focused) => {
                setFile(focused);
                setFocusing(null);
              }}
              onCancel={() => setFocusing(null)}
            />
          ) : file ? (
            <div className="flex items-center gap-3 rounded-2xl border border-indigo-200 bg-white/80 px-4 py-3 dark:border-indigo-900 dark:bg-zinc-900/60">
              <ImageIcon className="size-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <span className="flex-1 truncate text-sm text-zinc-800 dark:text-zinc-200" dir="auto">
                {file.name}
              </span>
              {!generate.isPending && (
                <button
                  type="button"
                  onClick={() => setFocusing(file)}
                  aria-label={t("تعديل التركيز", "Edit the focus")}
                  title={t("قصّ وتغطية", "Crop and cover")}
                  className="rounded-full p-1 text-zinc-400 transition hover:bg-zinc-100 hover:text-indigo-600 dark:hover:bg-zinc-800 dark:hover:text-indigo-400"
                >
                  <Crop className="size-4" />
                </button>
              )}
              {!generate.isPending && (
                <button
                  type="button"
                  onClick={() => setFile(null)}
                  aria-label={t("إزالة الملف", "Remove the file")}
                  className="rounded-full p-1 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:hover:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
          ) : (
            <label
              onDragOver={(event) => {
                event.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={cn(
                "flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition",
                isDragging
                  ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40"
                  : "border-indigo-200 bg-white/60 hover:border-indigo-400 dark:border-indigo-900 dark:bg-zinc-900/40"
              )}
            >
              <UploadCloud className="size-8 text-indigo-500 dark:text-indigo-400" />
              <span className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                {t("اسحب الصورة هنا أو اضغط للاختيار", "Drag the image here or click to choose")}
              </span>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">{t("بعد الاختيار: قصّ الصورة وغطِّ النص غير المهم", "Next: crop it and cover the text you don't need")}</span>
              <input
                type="file"
                accept={ACCEPT}
                className="hidden"
                onChange={(event) => pickFile(event.target.files?.[0])}
              />
            </label>
          )}
        </div>

        <div className={cn("px-6 pb-6", focusing && "hidden")}>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={!file || generate.isPending}
            className="relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-l from-indigo-600 dark:from-indigo-800 to-blue-400 dark:to-blue-600 px-6 py-3 font-bold text-white shadow-lg shadow-indigo-500/25 transition-all hover:shadow-indigo-500/40 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {generate.isPending && (
              <span className="absolute inset-y-0 -left-1/2 w-1/2 animate-shimmer bg-gradient-to-r from-transparent via-white/40 to-transparent" />
            )}
            <Sparkles className={cn("size-5", generate.isPending && "animate-spin")} />
            {generate.isPending ? t("جاري قراءة الصورة...", "Reading the image...") : t("استخراج المعلومة", "Extract the point")}
          </button>
        </div>
      </div>
    </div>
  );
};

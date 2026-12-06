"use client";

import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/app/lib/utils";
import { getApiErrorMessage } from "@/app/lib/api-error";
import { NAME_FIELD_CODES, apiErrorCode, apiErrorDetails, normalizeDigits } from "@/app/lib/tracking-table";
import {
  COLUMN_TYPES,
  COLUMN_TYPE_ORDER,
  TRACKING_LIMITS,
} from "@/app/constants/tracking-table.constants";
import { useSaveColumn } from "@/app/hooks/useTrackingTables";
import { ColumnType, TrackingColumn } from "@/app/types/tracking-table.types";
import { FieldError, Modal, inputClass, primaryButton, secondaryButton } from "../ui";
import { choiceChipClass } from "./Cell";
import { useI18n } from "@/app/hooks/useI18n";
import { tx } from "@/app/lib/i18n";
import { toastSuccess } from "@/app/lib/success-toast";

// values_dont_fit lists the students whose current value the new type can't
// hold; the exact shape isn't documented, so read the usual names.
const describeBadRow = (item: unknown): string => {
  if (item && typeof item === "object") {
    const r = item as Record<string, unknown>;
    const who = r.fullName ?? r.student ?? r.name ?? (r.row !== undefined ? tx(`صف ${r.row}`, `Row ${r.row}`) : r.rowId);
    const value = r.value ?? r.current;
    return [who, value !== undefined ? `"${String(value)}"` : null].filter(Boolean).join(": ");
  }
  return String(item);
};

export function ColumnDialog({
  groupId,
  column,
  onClose,
}: {
  groupId: string;
  column?: TrackingColumn; // edit when given, add otherwise
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState(column?.name ?? "");
  const [type, setType] = useState<ColumnType>(column?.type ?? "Exam");
  const [maxScore, setMaxScore] = useState(column?.maxScore ? String(column.maxScore) : "20");
  const [options, setOptions] = useState<string[]>(column?.options ?? []);
  const [optionDraft, setOptionDraft] = useState("");
  const [error, setError] = useState<{ message: string; rows: string[] } | null>(null);
  // column_name_required / name_too_long / column_name_taken go under the
  // name, max_score_required under the full mark.
  const [nameError, setNameError] = useState<string | null>(null);
  const [scoreError, setScoreError] = useState<string | null>(null);
  const save = useSaveColumn(groupId);

  const score = Number(normalizeDigits(maxScore));
  const scoreValid = Number.isFinite(score) && score >= 1 && score <= TRACKING_LIMITS.MAX_SCORE;
  const valid =
    name.trim().length > 0 &&
    (type !== "Exam" || scoreValid) &&
    (type !== "Choice" || options.length > 0 || optionDraft.trim().length > 0);

  const addOption = () => {
    const text = optionDraft.trim();
    if (text && !options.includes(text)) setOptions((prev) => [...prev, text]);
    setOptionDraft("");
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!valid || save.isPending) return;
    setError(null);
    setNameError(null);
    setScoreError(null);
    const finalOptions = optionDraft.trim() && !options.includes(optionDraft.trim())
      ? [...options, optionDraft.trim()]
      : options;
    save.mutate(
      {
        columnId: column?.id,
        body: {
          name: name.trim(),
          type,
          maxScore: type === "Exam" ? score : null,
          options: type === "Choice" ? finalOptions : null,
        },
      },
      {
        onSuccess: () => {
          if (column) toastSuccess("تم حفظ العمود", "Column saved");
        else toastSuccess("تمت إضافة العمود", "Column added");
          onClose();
        },
        onError: (err) => {
          const code = apiErrorCode(err) ?? "";
          if (NAME_FIELD_CODES.includes(code)) return setNameError(getApiErrorMessage(err));
          if (code === "max_score_required") return setScoreError(getApiErrorMessage(err));
          const details = apiErrorDetails<{ rows?: unknown[] }>(err);
          setError({
            message: getApiErrorMessage(err),
            rows: apiErrorCode(err) === "values_dont_fit" && Array.isArray(details?.rows)
              ? details.rows.slice(0, 8).map(describeBadRow)
              : [],
          });
        },
      },
    );
  };

  return (
    <Modal
      title={column ? t("تعديل العمود", "Edit the column") : t("عمود جديد", "New column")}
      description={column ? t("تغيير النوع يحوّل القيم الحالية إن أمكن.", "Changing the type converts the current values where possible.") : undefined}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={cn(secondaryButton, "flex-1")}>
            {t("إلغاء", "Cancel")}
          </button>
          <button type="submit" form="column-form" disabled={!valid || save.isPending} className={cn(primaryButton, "flex-1")}>
            {save.isPending ? t("جارٍ الحفظ...", "Saving...") : column ? t("حفظ", "Save") : t("إضافة العمود", "Add the column")}
          </button>
        </>
      }
    >
      <form id="column-form" onSubmit={submit} className="flex flex-col gap-5">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">{t("اسم العمود", "Column name")}</span>
          <input
            autoFocus
            dir="auto"
            value={name}
            maxLength={TRACKING_LIMITS.COLUMN_NAME}
            onChange={(e) => {
              setName(e.target.value);
              setNameError(null);
            }}
            placeholder={t("مثال: امتحان الشهر", "e.g. Monthly exam")}
            aria-invalid={!!nameError}
            className={inputClass}
          />
          <FieldError message={nameError} />
        </label>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">{t("النوع", "Type")}</span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {COLUMN_TYPE_ORDER.map((key) => {
              const { label, hint, Icon } = COLUMN_TYPES[key];
              const on = type === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setType(key)}
                  className={cn(
                    "flex flex-col items-start gap-1.5 rounded-2xl border p-3 text-start transition",
                    on
                      ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500 dark:bg-blue-500/10"
                      : "border-zinc-200 hover:border-zinc-300 dark:border-zinc-700 dark:hover:border-zinc-600",
                  )}
                >
                  <Icon size={18} className={on ? "text-blue-600 dark:text-blue-400" : "text-zinc-400"} />
                  <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100">{label}</span>
                  <span className="text-[11px] leading-4 text-zinc-500">{hint}</span>
                </button>
              );
            })}
          </div>
        </div>

        {type === "Exam" && (
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">{t("الدرجة النهائية", "Full mark")}</span>
            <input
              dir="ltr"
              inputMode="decimal"
              value={maxScore}
              onChange={(e) => {
                setMaxScore(e.target.value);
                setScoreError(null);
              }}
              className={cn(inputClass, "w-32 text-center")}
            />
            {!scoreValid && <span className="text-xs text-rose-600 dark:text-rose-400">{t(`من 1 إلى ${TRACKING_LIMITS.MAX_SCORE}`, `From 1 to ${TRACKING_LIMITS.MAX_SCORE}`)}</span>}
            {scoreValid && <FieldError message={scoreError} />}
          </label>
        )}

        {type === "Choice" && (
          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">{t("الاختيارات", "Choices")}</span>
            <div className="flex flex-wrap gap-1.5">
              {options.map((option) => (
                <span
                  key={option}
                  className={cn("inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold", choiceChipClass(options, option))}
                >
                  {option}
                  <button
                    type="button"
                    onClick={() => setOptions((prev) => prev.filter((o) => o !== option))}
                    aria-label={t(`حذف ${option}`, `Delete ${option}`)}
                    className="opacity-60 hover:opacity-100"
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
            <input
              dir="auto"
              value={optionDraft}
              onChange={(e) => setOptionDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addOption();
                }
              }}
              placeholder={t("اكتب اختيارًا واضغط Enter", "Type a choice and press Enter")}
              className={inputClass}
            />
          </div>
        )}

        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
            <p className="font-semibold">{error.message}</p>
            {error.rows.length > 0 && (
              <ul className="mt-1.5 list-inside list-disc space-y-0.5">
                {error.rows.map((row, i) => (
                  <li key={i}>{row}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </form>
    </Modal>
  );
}

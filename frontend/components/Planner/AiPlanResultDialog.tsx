"use client";

import { Fragment, type ReactNode } from "react";
import { CalendarDays, Sparkles, X } from "lucide-react";

import type { AiPlanResult, StudyPlanItem } from "@/app/services/motqin";
import { formatPlannerDate, formatShortDuration, priorityRank } from "@/app/lib/study-plan";
import { useI18n } from "@/app/hooks/useI18n";

interface AiPlanResultDialogProps {
  result: AiPlanResult;
  onClose: () => void;
}

// **bold** inside a line of the brief; everything else stays plain text.
const inline = (text: string): ReactNode[] =>
  text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <strong key={index} className="font-semibold text-zinc-900 dark:text-zinc-100">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    ),
  );

// The brief is a small Markdown: paragraphs, then "- " / "* " bullets.
// Rendered as text (no HTML from the server), in the order it came.
function Brief({ markdown }: { markdown: string }) {
  const blocks: ({ kind: "p"; text: string } | { kind: "ul"; items: string[] })[] = [];
  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const bullet = /^[-*•]\s+(.*)$/.exec(line);
    const last = blocks[blocks.length - 1];
    if (bullet) {
      if (last?.kind === "ul") last.items.push(bullet[1]);
      else blocks.push({ kind: "ul", items: [bullet[1]] });
    } else if (last?.kind === "p") {
      last.text += ` ${line}`;
    } else {
      blocks.push({ kind: "p", text: line.replace(/^#+\s*/, "") });
    }
  }

  return (
    <div className="space-y-2 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
      {blocks.map((block, index) =>
        block.kind === "p" ? (
          <p key={index}>{inline(block.text)}</p>
        ) : (
          <ul key={index} className="list-disc space-y-1 ps-5 marker:text-violet-400">
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex}>{inline(item)}</li>
            ))}
          </ul>
        ),
      )}
    </div>
  );
}

// "مهمة واحدة", "مهمتان", "3 مهام", "11 مهمة".
const arabicTaskCount = (count: number) =>
  count === 1 ? "مهمة واحدة" : count === 2 ? "مهمتان" : count >= 3 && count <= 10 ? `${count} مهام` : `${count} مهمة`;

const byDayThenPriority = (a: StudyPlanItem, b: StudyPlanItem) =>
  (a.date ?? "").localeCompare(b.date ?? "") || priorityRank(a.priority) - priorityRank(b.priority);

/**
 * What the AI planner just did: its summary (`brief`) and the tasks it
 * placed, one row each — title, day, duration — for the week it planned.
 */
export function AiPlanResultDialog({ result, onClose }: AiPlanResultDialogProps) {
  const { t, dir, locale } = useI18n();
  const items = [...(result.planList?.items ?? [])].sort(byDayThenPriority);
  const totalMinutes = items.reduce((sum, item) => sum + (item.durationInMinutes ?? 0), 0);
  const brief = result.brief?.trim();

  const dayLabel = (date?: string | null) => {
    if (!date) return t("بدون يوم", "No day");
    const weekday = new Date(`${date}T00:00:00`).toLocaleDateString(locale, { weekday: "long" });
    return `${weekday} ${formatPlannerDate(date)}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-plan-result-title"
      dir={dir}
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl dark:bg-zinc-900"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start gap-3 border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300">
            <Sparkles size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="ai-plan-result-title" className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
              {t("خطة الأسبوع القادم جاهزة", "Next week's plan is ready")}
            </h2>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-zinc-500 dark:text-zinc-400">
              {result.weekStart && result.weekEnd && (
                <span className="inline-flex items-center gap-1">
                  <CalendarDays size={13} />
                  <span dir="ltr">
                    {formatPlannerDate(result.weekStart)} - {formatPlannerDate(result.weekEnd)}
                  </span>
                </span>
              )}
              <span>
                {t(arabicTaskCount(items.length), `${items.length} ${items.length === 1 ? "task" : "tasks"}`)}
                {totalMinutes > 0 && ` · ${formatShortDuration(totalMinutes)}`}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            title={t("إغلاق", "Close")}
            className="shrink-0 text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
          >
            <X size={20} />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {brief && (
            <section className="rounded-xl border border-violet-100 bg-violet-50/60 p-4 dark:border-violet-900/40 dark:bg-violet-500/10">
              <h3 className="mb-2 text-xs font-bold text-violet-700 dark:text-violet-300">
                {t("ملخص الخطة", "Plan summary")}
              </h3>
              <Brief markdown={brief} />
            </section>
          )}

          {items.length > 0 ? (
            <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
              <table className="w-full text-sm">
                <thead className="bg-zinc-50 text-xs text-zinc-500 dark:bg-zinc-800/60 dark:text-zinc-400">
                  <tr>
                    <th className="px-4 py-2 text-start font-semibold">{t("المهمة", "Task")}</th>
                    <th className="px-4 py-2 text-start font-semibold">{t("اليوم", "Day")}</th>
                    <th className="px-4 py-2 text-start font-semibold">{t("المدة", "Duration")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-2.5 font-medium text-zinc-900 dark:text-zinc-100">{item.title}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-zinc-600 dark:text-zinc-300">{dayLabel(item.date)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-zinc-600 dark:text-zinc-300">
                        {formatShortDuration(item.durationInMinutes ?? 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-zinc-200 px-4 py-6 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
              {t("لم تُضف الخطة أي مهام.", "The plan didn't add any tasks.")}
            </p>
          )}
        </div>

        <div className="flex justify-end border-t border-zinc-100 px-6 py-4 dark:border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-800"
          >
            {t("عرض الأسبوع في المخطط", "See the week in the planner")}
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BookOpen, X } from "lucide-react";
import { toast } from "sonner";

import { useGetLessons } from "@/app/hooks/useGetLessons";
import { useGetSubjects } from "@/app/hooks/useGetSubjects";
import {
  CreateStudyPlanPayload,
  studyPlansService,
} from "@/app/services/motqin";
import { cn } from "@/app/lib/utils";
import { ExecutionSession, ExecutionTask } from "@/app/types/execution-board.types";
import { studySessionToExecutionSession } from "@/app/lib/study-plan";
import { GoalPicker } from "@/components/Planner/GoalPicker";
import { DurationFields } from "@/components/ui/DurationFields";
import { PerformanceSwitch } from "@/components/ui/PerformanceSwitch";
import { studyPlanErrorMessage } from "@/app/lib/study-plan-errors";
import { useI18n } from "@/app/hooks/useI18n";
import { toastSuccess } from "@/app/lib/success-toast";

const inputClass =
  "w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-blue-400 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100";

interface AddTaskDialogProps {
  date: string;
  // `sessions` are the ones the backend generated for a newly created task.
  onCreated: (task: ExecutionTask, sessions: ExecutionSession[]) => void;
  onClose: () => void;
  task?: ExecutionTask;
}

export const AddTaskDialog = ({ date, onCreated, onClose, task }: AddTaskDialogProps) => {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const isEditing = Boolean(task);
  const [source, setSource] = useState<"systematic" | "regular">("regular");
  const [subjectId, setSubjectId] = useState("");
  const [lessonId, setLessonId] = useState("");
  const [title, setTitle] = useState(task?.title ?? "");
  const [goalCategoryId, setGoalCategoryId] = useState<number | null>(task?.goalCategoryId ?? null);
  const [duration, setDuration] = useState(String(task?.estimatedMinutes ?? 60));
  const savedCounts = task?.countsInPerformance ?? true;
  const [countsInPerformance, setCountsInPerformance] = useState(savedCounts);
  const { data: subjects } = useGetSubjects();
  const { data: lessonsData, isFetching: lessonsLoading } = useGetLessons(subjectId);
  const selectedLesson = lessonsData?.lessons?.find((lesson) => String(lesson.lessonId) === lessonId);
  const resolvedTitle = source === "systematic" ? selectedLesson?.title ?? "" : title.trim();

  const mutation = useMutation({
    mutationFn: async () => {
      // → lesson first: without one the title is empty too, and "pick a lesson" is the real fix
      if (!isEditing && source === "systematic" && (!subjectId || !lessonId)) {
        throw new Error("lesson-required");
      }
      if (!resolvedTitle) throw new Error("title-required");
      if (isEditing && task) {
        if (!duration || Number(duration) <= 0) throw new Error("duration-required");
        // Changing the duration makes the backend regenerate the sessions;
        // the response carries the new ones.
        return studyPlansService.update(Number(task.id), {
          title: resolvedTitle,
          goalCategoryId,
          durationInMinutes: Number(duration),
          // Only when the student changed it.
          ...(countsInPerformance !== savedCounts ? { countsInPerformance } : {}),
        });
      }
      if (!duration || Number(duration) <= 0) throw new Error("duration-required");

      const payload: CreateStudyPlanPayload = {
        date,
        title: resolvedTitle,
        durationInMinutes: Number(duration),
        goalCategoryId,
        countsInPerformance,
      };
      if (source === "systematic") {
        payload.subjectId = Number(subjectId);
        payload.lessonId = Number(lessonId);
      }
      return studyPlansService.create(payload);
    },
    onSuccess: (created) => {
      const taskId = String(created.id ?? task?.id ?? crypto.randomUUID());
      const sessions = (created.studySessions ?? []).map((session) =>
        studySessionToExecutionSession(session, taskId, created.title),
      );
      onCreated({
        ...task,
        id: taskId,
        kind: task?.kind ?? "daily",
        title: created.title,
        goalCategoryId: created.goalCategoryId ?? goalCategoryId ?? undefined,
        priority: created.priority ?? task?.priority,
        subjectName: subjects?.find((subject) => subject.subjectID === Number(subjectId))?.name,
        estimatedMinutes: created.durationInMinutes,
        // What the server saved, not what the form held.
        countsInPerformance: created.countsInPerformance ?? countsInPerformance,
        completed: task?.completed ?? false,
        quizLink: task?.quizLink,
      }, sessions);
       queryClient.invalidateQueries({ queryKey: ["study-plans"] });
      if (isEditing) toastSuccess("تم تحديث المهمة", "Task updated");
      else toastSuccess("تمت إضافة المهمة", "Task added");
      onClose();
    },
    onError: (error) => {
      if (error.message === "title-required") return void toast.error(t("العنوان مطلوب.", "The title is required."));
      if (error.message === "lesson-required") return void toast.error(t("يرجى اختيار المادة والدرس.", "Choose the subject and the lesson."));
      if (error.message === "duration-required") return void toast.error(t("المدة يجب أن تكون أكبر من صفر.", "The duration must be more than zero."));
      // The server changed nothing — e.g. the block refused taking the task
      // out of performance — so the switch goes back to what it was.
      setCountsInPerformance(savedCounts);
      toast.error(studyPlanErrorMessage(error, t("حدث خطأ أثناء حفظ المهمة.", "Something went wrong while saving the task.")));
    },
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900">
        <div className="mb-5 flex items-center gap-4">
          <div className="flex shrink-0 items-center gap-2"><BookOpen className="text-blue-600 dark:text-blue-400" size={20} /><h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">{isEditing ? t("تعديل المهمة", "Edit the task") : t("إضافة مهمة", "Add a task")}</h2></div>
          {/* Beside the title, at most 30% of the dialog's width. */}
          <PerformanceSwitch checked={countsInPerformance} onChange={setCountsInPerformance} className="max-w-[30%]" />
          <button type="button" onClick={onClose} title={t("إغلاق", "Close")} className="ms-auto text-zinc-500 hover:text-zinc-900 dark:hover:text-white"><X size={20} /></button>
        </div>

        {!isEditing && <div className="mb-5 flex gap-2 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800">
          {(["systematic", "regular"] as const).map((value) => (
            <button key={value} type="button" onClick={() => setSource(value)} className={cn("flex-1 rounded-lg px-3 py-2 text-sm font-semibold", source === value ? "bg-white text-blue-700 shadow-sm dark:bg-zinc-900 dark:text-blue-400" : "text-zinc-500")}>{value === "systematic" ? t("مهمة مرتبطة بمواد الدراسة", "Task tied to your subjects") : t("مهمة أخرى", "Other task")}</button>
          ))}
        </div>}

        {isEditing ? (
          <label className="block text-sm text-zinc-700 dark:text-zinc-300">{t("عنوان المهمة", "Task title")}<input value={title} onChange={(event) => setTitle(event.target.value)} className={inputClass} /></label>
        ) : source === "systematic" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm text-zinc-700 dark:text-zinc-300">{t("المادة", "Subject")}<select value={subjectId} onChange={(event) => { setSubjectId(event.target.value); setLessonId(""); }} className={inputClass}><option value="">{t("اختر المادة", "Choose the subject")}</option>{subjects?.map((subject) => <option key={subject.subjectID} value={subject.subjectID}>{subject.name}</option>)}</select></label>
            <label className="text-sm text-zinc-700 dark:text-zinc-300">{t("الدرس", "Lesson")}<select value={lessonId} onChange={(event) => setLessonId(event.target.value)} disabled={!subjectId || lessonsLoading} className={inputClass}><option value="">{lessonsLoading ? t("جاري التحميل...", "Loading...") : t("اختر الدرس", "Choose the lesson")}</option>{lessonsData?.lessons?.map((lesson) => <option key={lesson.lessonId} value={lesson.lessonId}>{lesson.title}</option>)}</select></label>
          </div>
        ) : (
          <label className="block text-sm text-zinc-700 dark:text-zinc-300">{t("عنوان المهمة", "Task title")}<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder={t("مثال: قراءة الفصل الثاني", "e.g. Reading chapter two")} className={inputClass} /></label>
        )}

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="text-sm text-zinc-700 dark:text-zinc-300">{t("فئة الهدف", "Goal category")} <span className="text-xs text-zinc-400 block mt-1">{t("(اختياري)", "(optional)")}</span><div className="mt-1"><GoalPicker value={goalCategoryId} onChange={(id) => setGoalCategoryId(id)} className="rounded-lg border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-800" /></div></div>
          <DurationFields
            minutes={Number(duration)}
            onChange={(total) => setDuration(String(total))}
            label={t("المدة", "Duration")}
            labelClassName="text-sm text-zinc-700 dark:text-zinc-300"
            inputClassName={inputClass}
          />
        </div>

        <div className="mt-6 flex justify-end gap-2"><button type="button" onClick={onClose} className="rounded-lg border border-zinc-200 px-4 py-2 text-sm dark:border-zinc-700">{t("إلغاء", "Cancel")}</button><button type="button" onClick={() => mutation.mutate()} disabled={mutation.isPending} className="rounded-lg bg-blue-600 dark:bg-blue-700 px-5 py-2 text-sm font-semibold text-white disabled:opacity-60">{mutation.isPending ? t("جاري الحفظ...", "Saving...") : isEditing ? t("حفظ التعديل", "Save changes") : t("إضافة المهمة", "Add the task")}</button></div>
      </div>
    </div>
  );
};
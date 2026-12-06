"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { SubjectCardClient } from "@/components/SubjectCard.client";
import { SubjectNameDialog } from "@/components/SubjectNameDialog";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { SpacedRepetitionOverview } from "@/components/SpacedRepetitionOverview";
import {
  useCreateSubject,
  useDeleteSubject,
  useGetSubjects,
  useUpdateSubject,
} from "@/app/hooks/useGetSubjects";
import { getApiErrorMessage } from "@/app/lib/api-error";
import { MotqinPreferencesLink } from "@/components/Settings/Motqin/MotqinPreferencesLink";
import { useI18n } from "@/app/hooks/useI18n";
import { toastSuccess } from "@/app/lib/success-toast";

const subjectHref = (subject: Subject) =>
  `/subjects/${subject.subjectID}-${subject.name.toLowerCase().replace(/\s+/g, "-")}`;

const iconButtonClass =
  "p-2 rounded-full bg-white/90 border border-zinc-200 dark:border-zinc-800 text-zinc-500 transition hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800";

const SubjectsPage = () => {
  const { t } = useI18n();
  // Already ordered system subjects first, then the student's own.
  const { data: subjects, isPending, isError } = useGetSubjects();
  const createSubject = useCreateSubject();
  const updateSubject = useUpdateSubject();
  const deleteSubject = useDeleteSubject();

  const [isAdding, setIsAdding] = useState(false);
  const [editing, setEditing] = useState<Subject | null>(null);
  const [deleting, setDeleting] = useState<Subject | null>(null);

  const handleCreate = (name: string) =>
    createSubject.mutate(
      { name },
      {
        onSuccess: () => {
          setIsAdding(false);
          toastSuccess("تمت إضافة المادة", "Subject added");
        },
        onError: (error) => toast.error(getApiErrorMessage(error)),
      },
    );

  const handleUpdate = (name: string) => {
    if (!editing) return;
    updateSubject.mutate(
      { id: editing.subjectID, name },
      {
        onSuccess: () => {
          setEditing(null);
          toastSuccess("تم تعديل اسم المادة", "Subject renamed");
        },
        onError: (error) => toast.error(getApiErrorMessage(error)),
      },
    );
  };

  const handleDelete = () => {
    if (!deleting) return;
    const id = deleting.subjectID;
    setDeleting(null);
    deleteSubject.mutate(id, {
      onSuccess: () => toastSuccess("تم حذف المادة", "Subject deleted"),
      onError: (error) => toast.error(getApiErrorMessage(error)),
    });
  };

  return (
    <div className="bg-zinc-100 dark:bg-zinc-800 min-h-screen flex flex-col gap-6 px-10">
      {/* Spaced-repetition reviews — missed and coming */}
      <div className="mx-5 px-7 pt-10">
        <SpacedRepetitionOverview />
      </div>

      {/* Header */}
      <div className="p-10 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl text-blue-950 dark:text-blue-200 font-bold">{t("المواد الدراسية", "Subjects")}</h1>
        <div className="flex flex-wrap items-center gap-3">
          <MotqinPreferencesLink />
          <button
            type="button"
            onClick={() => setIsAdding(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-blue-600 dark:bg-blue-700 text-white font-semibold transition hover:bg-blue-700 dark:hover:bg-blue-800"
          >
            <Plus className="size-4" />
            {t("إضافة مادة", "Add a subject")}
          </button>
        </div>
      </div>

      {/* Subjects List */}
      <div className="flex flex-col gap-6 m-5 px-7">
        {isPending && <p className="text-zinc-500">{t("جاري تحميل المواد...", "Loading subjects...")}</p>}

        {isError && (
          <p className="text-red-600 dark:text-red-400">{t("تعذّر تحميل المواد. حاول مرة أخرى.", "Couldn't load the subjects. Try again.")}</p>
        )}

        {subjects?.map((subject) => (
          <SubjectCardClient
            key={subject.subjectID}
            title={subject.name}
            href={subjectHref(subject)}
            // Only the student's own subjects can be renamed or deleted;
            // curriculum (system) subjects are read-only.
            badge={
              subject.isMine && (
                <span className="px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-400 text-xs font-semibold">
                  {t("مادتي", "Mine")}
                </span>
              )
            }
            actions={
              subject.isMine && (
                <>
                  <button
                    type="button"
                    aria-label={t(`تعديل ${subject.name}`, `Edit ${subject.name}`)}
                    onClick={() => setEditing(subject)}
                    className={iconButtonClass}
                  >
                    <Pencil className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={t(`حذف ${subject.name}`, `Delete ${subject.name}`)}
                    onClick={() => setDeleting(subject)}
                    className={`${iconButtonClass} hover:!text-red-600 dark:text-red-400`}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </>
              )
            }
          ></SubjectCardClient>
        ))}
      </div>

      {isAdding && (
        <SubjectNameDialog
          title={t("إضافة مادة", "Add a subject")}
          submitLabel={t("إضافة", "Add")}
          isPending={createSubject.isPending}
          onSubmit={handleCreate}
          onCancel={() => setIsAdding(false)}
        />
      )}

      {editing && (
        <SubjectNameDialog
          title={t("تعديل اسم المادة", "Rename the subject")}
          submitLabel={t("حفظ", "Save")}
          initialName={editing.name}
          isPending={updateSubject.isPending}
          onSubmit={handleUpdate}
          onCancel={() => setEditing(null)}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title={t("حذف المادة؟", "Delete the subject?")}
          message={t(
            `ستُزال "${deleting.name}" والدروس التي أضفتها تحتها من قائمتك، وتظل الخطط والجلسات المرتبطة بها تعمل كما هي.`,
            `"${deleting.name}" and the lessons you added under it leave your list; plans and sessions tied to it keep working as they are.`,
          )}
          confirmLabel={t("حذف", "Delete")}
          cancelLabel={t("إلغاء", "Cancel")}
          onConfirm={handleDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </div>
  );
};

export default SubjectsPage;

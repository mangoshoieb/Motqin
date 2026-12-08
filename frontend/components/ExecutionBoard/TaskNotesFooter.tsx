"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Maximize2, NotebookPen, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { NoteEditorPopup } from "@/components/ExecutionBoard/NoteEditorPopup";
import { cn } from "@/app/lib/utils";
import {
  RichTextContent,
  RichTextEditor,
  caretOffsetFromPoint,
  isRichTextEmpty,
} from "@/components/ui/RichTextEditor";
import { useI18n } from "@/app/hooks/useI18n";
import { toastSuccess } from "@/app/lib/success-toast";

// The notes colour — the footer's background. It's the --notes-bg the task
// card defines (ExecutionTaskRow) and frames its lower sides with, so the
// frame and the footer are exactly the same colour.
const NOTES_TINT = "bg-(--notes-bg)";

// How long typing has to pause before the note saves itself.
const AUTOSAVE_MS = 1000;

// First line of a note as plain text, for the collapsed footer's preview.
const previewOf = (html: string) =>
  html
    .replace(/<\/(p|li|div)>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

interface TaskNotesFooterProps {
  notes: string[]; // the student's own (userNotes), oldest first
  systemNotes?: string[]; // from the AI planner — shown, never edited
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Bumped by the options menu's t("إضافة ملاحظة", "Add a note") to open a new-note editor.
  composeRequest: number;
  onChange: (notes: string[]) => void;
  // The task's name, for the expanded (popup) view's heading.
  title?: string;
}

// A thin footer along the bottom of the task card: the notes icon, how many
// there are and a preview of the latest, plus "add". Opening it lists every
// note, each one editable and deletable on its own. There's no save button:
// a note saves itself a moment after typing stops and when the editor loses
// focus; Escape drops what wasn't saved yet.
export const TaskNotesFooter = ({
  notes,
  systemNotes = [],
  open,
  onOpenChange,
  composeRequest,
  onChange,
  title,
}: TaskNotesFooterProps) => {
  const { t, isEn } = useI18n();
  // The note being edited is open in a popup (a bigger space) instead of in
  // its place in the list. Only ever one note; it ends with the edit.
  const [expanded, setExpanded] = useState(false);
  // Moving the open editor into the popup unmounts the inline one; a blur
  // that comes from that must not close the edit.
  const movingRef = useRef(false);
  // Which note is in the editor: its index, "new" for one being written, or
  // none. A new note's first autosave appends it; savedAs is where it landed,
  // so later saves update it — while the editor stays in the same spot and
  // keeps focus.
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [savedAs, setSavedAs] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  // What the open note held before this edit, for Escape.
  const [original, setOriginal] = useState<string | null>(null);
  // Where in the note's text it was clicked, so the editor opens with the
  // cursor there (undefined = at the end).
  const [caretOffset, setCaretOffset] = useState<number | undefined>(undefined);

  // Whether the open list is tall enough to deserve a "hide" button at its
  // end as well as the one in the header.
  const listRef = useRef<HTMLDivElement>(null);
  const [tall, setTall] = useState(false);
  const listShown = open && (notes.length + systemNotes.length > 0 || editing !== null);
  useEffect(() => {
    const list = listRef.current;
    if (!listShown || !list) return;
    const observer = new ResizeObserver(([entry]) => setTall(entry.contentRect.height > 260));
    observer.observe(list);
    return () => observer.disconnect();
  }, [listShown]);

  // Open note → popup (from its editor's expand button or the note's own).
  const expandEditing = () => {
    movingRef.current = true;
    window.setTimeout(() => (movingRef.current = false), 0);
    setExpanded(true);
  };

  const startEditing = (target: number | "new", caret?: number) => {
    const value = target === "new" ? "" : notes[target] ?? "";
    setOriginal(target === "new" ? null : value);
    setSavedAs(null);
    setCaretOffset(caret);
    setDraft(value);
    setEditing(target);
    onOpenChange(true);
  };

  // The menu asked for a new note.
  const [seenRequest, setSeenRequest] = useState(composeRequest);
  if (composeRequest !== seenRequest) {
    setSeenRequest(composeRequest);
    setOriginal(null);
    setCaretOffset(undefined);
    setSavedAs(null);
    setDraft("");
    setEditing("new");
  }

  // Saves the draft if it differs from what's stored; `close` also shuts
  // the editor (on blur). An emptied note is removed.
  const commit = (close: boolean) => {
    if (editing === null) return;
    const empty = isRichTextEmpty(draft);
    const target = editing === "new" ? savedAs : editing;
    let remaining = notes.length;
    if (target === null) {
      if (!empty) {
        onChange([...notes, draft]);
        setSavedAs(notes.length);
        remaining += 1;
      }
    } else if (draft !== notes[target]) {
      onChange(empty ? notes.filter((_, i) => i !== target) : notes.map((note, i) => (i === target ? draft : note)));
      if (empty) {
        close = true;
        remaining -= 1;
      }
    }
    if (close) {
      setEditing(null);
      setSavedAs(null);
      collapseIfEmpty(remaining);
    }
  };

  // Nothing written and nothing left: shrink back to the half box.
  const collapseIfEmpty = (remainingNotes: number) => {
    if (remainingNotes + systemNotes.length === 0) onOpenChange(false);
  };

  // Autosave once typing pauses.
  const commitRef = useRef(commit);
  useEffect(() => {
    commitRef.current = commit;
  });
  useEffect(() => {
    if (editing === null) return;
    const timer = window.setTimeout(() => commitRef.current(false), AUTOSAVE_MS);
    return () => window.clearTimeout(timer);
  }, [draft, editing]);

  // Escape: put the note back as it was before this edit (a new one is
  // dropped altogether).
  const revert = () => {
    if (editing === "new") {
      // Already autosaved once — take it back out.
      if (savedAs !== null) onChange(notes.filter((_, i) => i !== savedAs));
      setEditing(null);
      setSavedAs(null);
      collapseIfEmpty(savedAs !== null ? notes.length - 1 : notes.length);
    } else if (editing !== null) {
      const before = original;
      if (before !== null && notes[editing] !== before) {
        onChange(notes.map((note, i) => (i === editing ? before : note)));
      }
      setEditing(null);
    }
    setDraft("");
  };

  const remove = (index: number) => {
    const before = notes;
    onChange(notes.filter((_, i) => i !== index));
    // Clicking delete has already blurred (and closed) any open editor.
    if (editing === index) setEditing(null);
    collapseIfEmpty(notes.length - 1);
    toastSuccess("تم حذف الملاحظة", "Note deleted", { // i18n-ok
      action: { label: t("تراجع", "Undo"), onClick: () => onChange(before) },
    });
  };

  const total = notes.length + systemNotes.length;
  const latest = notes.at(-1) ?? systemNotes.at(-1);

  // The edit ended (saved on blur, or Escape): the popup goes with it.
  if (expanded && editing === null) setExpanded(false);

  const renderEditor = (inPopup: boolean) => (
    <RichTextEditor
      value={draft}
      onChange={setDraft}
      onBlur={() => {
        if (movingRef.current) commitRef.current(false);
        else commitRef.current(true);
      }}
      onEscape={revert}
      placeholder={t("اكتب ملاحظتك... تُحفظ تلقائيًا", "Write your note... it saves on its own")}
      autoFocus
      caretOffset={inPopup ? undefined : caretOffset}
      minHeightClass={inPopup ? "min-h-64" : "min-h-16"}
      onExpand={inPopup ? undefined : expandEditing}
    />
  );
  // Inline, unless the open note is in the popup.
  const editor = expanded ? null : renderEditor(false);

  // Every note, newest first.
  const noteItems = (
    <>
          {/* Newest first: a note being written goes on top, then the
              saved ones from the latest back (they're stored oldest first). */}
          {editing === "new" && editor}

          {notes
            .map((note, index) => ({ note, index }))
            .reverse()
            .map(({ note, index }) =>
              // The new note being written stays in the editor above.
              editing === "new" && index === savedAs ? null : editing === index && !expanded ? (
                <div key={index}>{editor}</div>
              ) : (
                <div
                  key={index}
                  className="group flex items-start gap-2 rounded-lg bg-white px-3 py-2 shadow-sm dark:bg-zinc-900"
                >
                  <div
                    role="button"
                    tabIndex={0}
                    title={t("تعديل الملاحظة", "Edit the note")}
                    // Opens the editor with the cursor where the text was
                    // clicked, so one click is enough to change a word.
                    onClick={(event) =>
                      startEditing(index, caretOffsetFromPoint(event.currentTarget, event.clientX, event.clientY))
                    }
                    onKeyDown={(event) => {
                      if (event.key === "Enter") startEditing(index);
                    }}
                    className="min-w-0 flex-1 cursor-text"
                  >
                    <RichTextContent value={note} className="text-sm text-zinc-600 dark:text-zinc-300" />
                  </div>
                  <div className="flex shrink-0 gap-0.5 opacity-60 transition group-hover:opacity-100">
                    <button
                      type="button"
                      title={t("توسيع الملاحظة", "Expand the note")}
                      aria-label={t("توسيع الملاحظة", "Expand the note")}
                      onClick={() => {
                        startEditing(index);
                        setExpanded(true);
                      }}
                      className="flex size-7 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                    >
                      <Maximize2 size={13} />
                    </button>
                    <button
                      type="button"
                      title={t("تعديل الملاحظة", "Edit the note")}
                      onClick={() => startEditing(index)}
                      className="flex size-7 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      title={t("حذف الملاحظة", "Delete the note")}
                      onClick={() => remove(index)}
                      className="flex size-7 items-center justify-center rounded-md text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30 dark:hover:text-red-400"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ),
            )}

          {/* The AI planner's notes came with the task — oldest, so last. */}
          {systemNotes.map((note, index) => (
            <div
              key={`system-${index}`}
              className="rounded-lg border border-violet-100 bg-violet-50 px-3 py-2 dark:border-violet-900/40 dark:bg-violet-950/30"
            >
              <p className="mb-1 flex items-center gap-1 text-[10px] font-semibold text-violet-700 dark:text-violet-300">
                <Sparkles size={11} />
                {t("من المخطط الذكي", "From the smart planner")}
              </p>
              <RichTextContent value={note} className="text-sm text-zinc-600 dark:text-zinc-300" />
            </div>
          ))}

    </>
  );


  const countLabel =
    isEn ? (total === 1 ? "1 note" : `${total} notes`) :
    total === 1 ? "ملاحظة واحدة" : total === 2 ? "ملاحظتان" : `${total} ملاحظات`; // i18n-ok

  return (
    // Collapsed, the box covers the right half of the card's bottom; a click
    // anywhere on it widens it to the full width (past the card's 8px side
    // frame) and opens a new note to type into.
    <div
      className={cn(
        "relative -mx-2 self-start transition-[width,border-radius] duration-300 ease-out",
        NOTES_TINT,
        open ? "w-[calc(100%+1rem)] rounded-b-lg" : "w-[calc(50%+0.5rem)] rounded-es-lg rounded-e-xl",
      )}
    >
      {open ? (
        <div className="flex h-10 items-center gap-2 px-4">
          <button
            type="button"
            onClick={() => {
              if (editing !== null) commit(true);
              onOpenChange(false);
            }}
            aria-expanded
            title={t("إخفاء الملاحظات", "Hide notes")}
            className="flex min-w-0 flex-1 items-center gap-2 text-start text-xs text-blue-900/80 transition hover:text-blue-950 dark:text-blue-200/80 dark:hover:text-blue-100"
          >
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white/70 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
              <NotebookPen size={13} />
            </span>
            {total > 0 && <span className="shrink-0 font-semibold">{countLabel}</span>}
            <ChevronDown size={14} className="shrink-0 rotate-180" />
          </button>

          {editing !== "new" && (
            <button
              type="button"
              onClick={() => startEditing("new")}
              className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-blue-800 transition hover:bg-white/60 dark:text-blue-200 dark:hover:bg-blue-950/50"
            >
              <Plus size={12} />
              {t("إضافة ملاحظة", "Add a note")}
            </button>
          )}
        </div>
      ) : (
        // The whole half box is the way in.
        <button
          type="button"
          onClick={() => startEditing("new")}
          aria-expanded={false}
          aria-label={t("إضافة ملاحظة", "Add a note")}
          title={total > 0 ? t("عرض الملاحظات وإضافة ملاحظة", "Show notes and add a note") : t("إضافة ملاحظة", "Add a note")}
          className="flex h-10 w-full min-w-0 cursor-text items-center gap-2 px-4 text-start text-xs text-blue-900/80 dark:text-blue-200/80"
        >
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white/70 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
            <NotebookPen size={13} />
          </span>
          {total > 0 ? (
            <span className="shrink-0 font-semibold">{countLabel}</span>
          ) : (
            <span className="flex shrink-0 items-center gap-1 font-semibold">
              <Plus size={12} />
              {t("أضف ملاحظة", "Add a note")}
            </span>
          )}
          {latest && (
            <span className="min-w-0 truncate text-blue-800/60 dark:text-blue-200/50">· {previewOf(latest)}</span>
          )}
        </button>
      )}

      {open && (total > 0 || editing !== null) && (
        <div
          ref={listRef}
          className="flex flex-col gap-2 border-t border-blue-200/70 px-4 py-3 dark:border-blue-800/40"
        >
          {noteItems}

          {/* A long list: a way to fold it from the bottom too, without
              scrolling back up to the header. */}
          {tall && (
            <button
              type="button"
              onClick={() => {
                if (editing !== null) commit(true);
                onOpenChange(false);
              }}
              className="mt-1 flex items-center justify-center gap-1 self-center rounded-full px-3 py-1 text-[11px] font-semibold text-blue-800 transition hover:bg-white/60 dark:text-blue-200 dark:hover:bg-blue-950/50"
            >
              <ChevronDown size={13} className="rotate-180" />
              {t("إخفاء الملاحظات", "Hide notes")}
            </button>
          )}
        </div>
      )}

      {expanded && editing !== null && (
        <NoteEditorPopup heading={t("ملاحظة", "Note")} subtitle={title} onClose={() => setExpanded(false)}>
          {renderEditor(true)}
        </NoteEditorPopup>
      )}
    </div>
  );
};

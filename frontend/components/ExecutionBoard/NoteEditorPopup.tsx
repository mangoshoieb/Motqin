"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { NotebookPen, X } from "lucide-react";
import { useI18n } from "@/app/hooks/useI18n";

interface NoteEditorPopupProps {
  heading: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * One note in a window of its own — a bigger space to read and write it.
 * Rendered into <body>, so a transformed / dragged card can't trap it.
 * Whatever's open in it saves the way it does inline (on blur), so closing
 * first moves the focus out.
 */
export function NoteEditorPopup({ heading, subtitle, onClose, children }: NoteEditorPopupProps) {
  const { t, dir } = useI18n();

  const close = () => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    onClose();
  };

  // Escape closes it — unless something inside handled it first (an open
  // task note uses Escape to drop its unsaved edit).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={heading}
      dir={dir}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-blue-100 shadow-xl dark:bg-blue-950">
        <div className="flex items-center gap-3 border-b border-blue-200/70 px-5 py-3 dark:border-blue-800/40">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/70 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300">
            <NotebookPen size={16} />
          </span>
          <h2 className="min-w-0 flex-1 truncate text-base font-bold text-blue-950 dark:text-blue-50">
            {heading}
            {subtitle && <span className="font-normal text-blue-900/70 dark:text-blue-200/70"> · {subtitle}</span>}
          </h2>
          <button
            type="button"
            onClick={close}
            title={t("إغلاق", "Close")}
            aria-label={t("إغلاق", "Close")}
            className="flex size-8 shrink-0 items-center justify-center rounded-md text-blue-900/70 transition hover:bg-white/60 dark:text-blue-200/70 dark:hover:bg-blue-900/50"
          >
            <X size={18} />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

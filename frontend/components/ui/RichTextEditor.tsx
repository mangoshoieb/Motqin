"use client";

import { useEffect, useRef, useState } from "react";
import {
  EditorContent,
  Extension,
  Mark,
  mergeAttributes,
  useEditor,
  useEditorState,
  type Editor,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Placeholder from "@tiptap/extension-placeholder";
import {
  Bold,
  Heading,
  Highlighter,
  Italic,
  List,
  Maximize2,
  ListChecks,
  ListOrdered,
  Strikethrough,
  Underline,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/app/lib/utils";
import { tx } from "@/app/lib/i18n";
import { useI18n } from "@/app/hooks/useI18n";

// Notes are stored as the HTML this editor produces; an old plain-text note
// loads fine (Tiptap wraps it in a paragraph). `isRichTextEmpty` is what
// callers use to decide whether there's a note at all — an "empty" editor
// still serialises to `<p></p>`.
export const isRichTextEmpty = (html: string | null | undefined) =>
  !html || html.replace(/<[^>]*>/g, "").trim().length === 0;

// Five highlight colours, saved as <mark data-color="…">; globals.css
// paints each (with a darker partner in dark mode).
export const HIGHLIGHT_COLORS = [
  { id: "yellow", swatch: "#fde047", ar: "أصفر", en: "Yellow" },
  { id: "green", swatch: "#86efac", ar: "أخضر", en: "Green" },
  { id: "blue", swatch: "#93c5fd", ar: "أزرق", en: "Blue" },
  { id: "pink", swatch: "#f9a8d4", ar: "وردي", en: "Pink" },
  { id: "orange", swatch: "#fdba74", ar: "برتقالي", en: "Orange" },
] as const;

const Highlight = Mark.create({
  name: "highlight",
  addAttributes() {
    return {
      color: {
        default: "yellow",
        parseHTML: (element) => element.getAttribute("data-color") || "yellow",
        renderHTML: (attributes) => ({ "data-color": attributes.color }),
      },
    };
  },
  parseHTML() {
    return [{ tag: "mark" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["mark", mergeAttributes(HTMLAttributes), 0];
  },
  addKeyboardShortcuts() {
    // Selected text only — with nothing selected the keys do nothing (no
    // "highlight what I type next", unlike bold).
    return {
      "Mod-Shift-h": () =>
        !this.editor.state.selection.empty && this.editor.commands.toggleMark(this.name, { color: "yellow" }),
    };
  },
});

// The same list shortcuts Jira uses: Ctrl+Shift+8 bullets, +7 numbers (the
// kit's own), +6 checkboxes (Tiptap's default is +9).
const ChecklistShortcut = TaskList.extend({
  addKeyboardShortcuts() {
    return { "Mod-Shift-6": () => this.editor.commands.toggleTaskList() };
  },
});

// One heading size only — a little bigger and bolder than the text.
const HeadingShortcut = Extension.create({
  name: "headingShortcut",
  addKeyboardShortcuts() {
    return { "Mod-Alt-1": () => this.editor.commands.toggleHeading({ level: 3 }) };
  },
});

const extensions = (placeholder?: string) => [
  // Bold, italic, underline, strike, bullet + numbered lists come with the kit.
  StarterKit.configure({ heading: { levels: [3] }, codeBlock: false, blockquote: false, horizontalRule: false }),
  HeadingShortcut,
  ChecklistShortcut,
  TaskItem.configure({ nested: true }),
  Highlight,
  Placeholder.configure({ placeholder: placeholder ?? "" }),
];

// "Ctrl" on Windows/Linux, "⌘" on a Mac — for the toolbar tooltips.
const modKey = () =>
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl";
const withShortcut = (title: string, keys: string) => `${title} (${keys.replace("Mod", modKey())})`;

interface ToolbarButton {
  icon: LucideIcon;
  title: string;
  isActive: (editor: Editor) => boolean;
  run: (editor: Editor) => void;
}

const toolbar: ToolbarButton[] = [
  { icon: Bold, get title() { return withShortcut(tx("عريض", "Bold"), "Mod+B"); }, isActive: (e) => e.isActive("bold"), run: (e) => e.chain().focus().toggleBold().run() },
  { icon: Italic, get title() { return withShortcut(tx("مائل", "Italic"), "Mod+I"); }, isActive: (e) => e.isActive("italic"), run: (e) => e.chain().focus().toggleItalic().run() },
  { icon: Underline, get title() { return withShortcut(tx("تحته خط", "Underline"), "Mod+U"); }, isActive: (e) => e.isActive("underline"), run: (e) => e.chain().focus().toggleUnderline().run() },
  { icon: Strikethrough, get title() { return withShortcut(tx("يتوسطه خط", "Strikethrough"), "Mod+Shift+S"); }, isActive: (e) => e.isActive("strike"), run: (e) => e.chain().focus().toggleStrike().run() },
  { icon: Heading, get title() { return withShortcut(tx("عنوان", "Heading"), "Mod+Alt+1"); }, isActive: (e) => e.isActive("heading"), run: (e) => e.chain().focus().toggleHeading({ level: 3 }).run() },
  { icon: List, get title() { return withShortcut(tx("قائمة نقطية", "Bulleted list"), "Mod+Shift+8"); }, isActive: (e) => e.isActive("bulletList"), run: (e) => e.chain().focus().toggleBulletList().run() },
  { icon: ListOrdered, get title() { return withShortcut(tx("قائمة مرقمة", "Numbered list"), "Mod+Shift+7"); }, isActive: (e) => e.isActive("orderedList"), run: (e) => e.chain().focus().toggleOrderedList().run() },
  { icon: ListChecks, get title() { return withShortcut(tx("قائمة مهام", "Checklist"), "Mod+Shift+6"); }, isActive: (e) => e.isActive("taskList"), run: (e) => e.chain().focus().toggleTaskList().run() },
];

/** The highlighter button and its five-colour palette. */
// Works on a selection only: with nothing selected the button is off.
function HighlightPicker({
  editor,
  activeColor,
  hasSelection,
}: {
  editor: Editor | null;
  activeColor: string | null;
  hasSelection: boolean;
}) {
  const { t, isAr } = useI18n();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  // The selection went away (clicked into the text): fold the palette.
  if (open && !hasSelection) setOpen(false);

  const pick = (color: string | null) => {
    if (!editor || editor.state.selection.empty) return;
    const chain = editor.chain().focus();
    if (color === null || color === activeColor) chain.unsetMark("highlight").run();
    else chain.setMark("highlight", { color }).run();
    setOpen(false);
  };

  const title = hasSelection
    ? withShortcut(t("تظليل", "Highlight"), "Mod+Shift+H")
    : t("حدد نصًا لتظليله", "Select some text to highlight it");
  const current = HIGHLIGHT_COLORS.find((color) => color.id === activeColor);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        title={title}
        aria-label={title}
        aria-expanded={open}
        disabled={!editor || !hasSelection}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          "flex size-7 flex-col items-center justify-center rounded-md text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-800 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-zinc-100",
          hasSelection && (open || current) && "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300",
        )}
      >
        <Highlighter size={14} />
        <span className="mt-0.5 h-0.5 w-3.5 rounded-full" style={{ backgroundColor: current?.swatch ?? "#fde047" }} />
      </button>
      {open && (
        <div className="absolute start-0 top-8 z-30 flex items-center gap-1 rounded-lg border border-zinc-200 bg-white p-1.5 shadow-lg dark:border-zinc-700 dark:bg-zinc-800">
          {HIGHLIGHT_COLORS.map((color) => (
            <button
              key={color.id}
              type="button"
              title={isAr ? color.ar : color.en}
              aria-label={isAr ? color.ar : color.en}
              aria-pressed={activeColor === color.id}
              onClick={() => pick(color.id)}
              className={cn(
                "size-6 rounded-full border border-black/10 transition hover:scale-110",
                activeColor === color.id && "ring-2 ring-blue-500 ring-offset-1 dark:ring-offset-zinc-800",
              )}
              style={{ backgroundColor: color.swatch }}
            />
          ))}
          <button
            type="button"
            title={t("بدون تظليل", "No highlight")}
            aria-label={t("بدون تظليل", "No highlight")}
            onClick={() => pick(null)}
            className="relative size-6 overflow-hidden rounded-full border border-zinc-300 bg-white transition hover:scale-110 dark:border-zinc-600 dark:bg-zinc-700"
          >
            <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rotate-45 bg-red-500" />
          </button>
        </div>
      )}
    </div>
  );
}

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  onBlur?: () => void;
  onEscape?: () => void;
  placeholder?: string;
  autoFocus?: boolean;
  className?: string; // the editing surface
  minHeightClass?: string;
  // Where to put the cursor on opening, as a character offset into the
  // note's text (see caretOffsetFromPoint) — so clicking a word in a read-only
  // note lands the cursor right there instead of at the end.
  caretOffset?: number;
  // Shows an expand button at the end of the toolbar (open in a popup).
  onExpand?: () => void;
}

/**
 * How many characters into `container`'s text the point (x, y) falls —
 * for a click on a read-only note, to open the editor at the same spot.
 */
export const caretOffsetFromPoint = (container: HTMLElement, x: number, y: number): number | undefined => {
  type CaretPosition = { offsetNode: Node; offset: number };
  const doc = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => CaretPosition | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };
  let node: Node | null = null;
  let offset = 0;
  const position = doc.caretPositionFromPoint?.(x, y);
  if (position) {
    node = position.offsetNode;
    offset = position.offset;
  } else {
    const range = doc.caretRangeFromPoint?.(x, y);
    if (range) {
      node = range.startContainer;
      offset = range.startOffset;
    }
  }
  if (!node || !container.contains(node)) return undefined;
  const before = document.createRange();
  before.selectNodeContents(container);
  before.setEnd(node, offset);
  return before.toString().length;
};

/** Notes editor: a small formatting toolbar over a Tiptap surface. */
export function RichTextEditor({
  value,
  onChange,
  onBlur,
  onEscape,
  placeholder,
  autoFocus = false,
  className,
  minHeightClass = "min-h-22",
  caretOffset,
  onExpand,
}: RichTextEditorProps) {
  const { dir, t } = useI18n();
  const expandLabel = t("توسيع", "Expand");
  const editor = useEditor({
    extensions: extensions(placeholder),
    content: value,
    // Every paragraph, heading and list takes its direction from its first
    // letter (dir="auto"): Arabic starts on the right, anything else on the
    // left. An empty line follows the page.
    textDirection: "auto",
    // With a caret offset the cursor is placed by the effect below instead —
    // Tiptap applies autofocus a tick after creating the editor, so "end"
    // would land after (and override) it.
    autofocus: autoFocus && caretOffset === undefined ? "end" : false,
    // The page is server-rendered; the editor must only mount on the client.
    immediatelyRender: false,
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? "" : editor.getHTML()),
    onBlur: () => onBlur?.(),
    editorProps: {
      attributes: {
        dir,
        class: cn(
          "rich-text w-full text-sm text-zinc-900 outline-none dark:text-zinc-100",
          minHeightClass,
        ),
      },
      handleKeyDown: (_view, event) => {
        if (event.key === "Escape" && onEscape) {
          onEscape();
          return true;
        }
        return false;
      },
    },
  });

  // Which toolbar buttons are "on" for the current selection. Read through
  // useEditorState so it updates on every transaction — including toggling
  // bold on an empty selection, which only sets a stored mark and wouldn't
  // otherwise re-render until the first character is typed.
  const activeStates = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      buttons: current ? toolbar.map(({ isActive }) => isActive(current)) : toolbar.map(() => false),
      highlight: current?.isActive("highlight") ? ((current.getAttributes("highlight").color as string) ?? "yellow") : null,
      hasSelection: current ? !current.state.selection.empty : false,
    }),
  });

  // Opened from a click on the note: move the cursor to the clicked spot by
  // counting the same characters through the document's text nodes. Once,
  // when the editor is ready.
  useEffect(() => {
    if (!editor || caretOffset === undefined) return;
    let remaining = caretOffset;
    let target: number | null = null;
    editor.state.doc.descendants((node, pos) => {
      if (target !== null) return false;
      if (!node.isText) return true;
      const length = node.text?.length ?? 0;
      if (remaining <= length) {
        target = pos + remaining;
        return false;
      }
      remaining -= length;
      return false;
    });
    // A tick later, once the view is attached and laid out.
    const timer = window.setTimeout(() => {
      if (!editor.isDestroyed) editor.commands.focus(target ?? "end");
    }, 0);
    return () => window.clearTimeout(timer);
    // Only on opening — later offsets would yank the cursor mid-typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);

  // Keep the surface in sync when the caller resets the value (e.g. Escape
  // restores the saved note) without clobbering what's being typed.
  useEffect(() => {
    if (!editor) return;
    const current = editor.isEmpty ? "" : editor.getHTML();
    if (value !== current) editor.commands.setContent(value || "", { emitUpdate: false });
  }, [editor, value]);

  return (
    <div
      className={cn(
        "rounded-lg border border-zinc-200 bg-white transition focus-within:border-blue-400 dark:border-zinc-700 dark:bg-zinc-800 dark:focus-within:border-blue-500",
        className,
      )}
    >
      <div
        className="flex flex-wrap items-center gap-0.5 border-b border-zinc-100 px-1.5 py-1 dark:border-zinc-700"
        // Keep the editor's selection while pressing a toolbar button.
        onMouseDown={(event) => event.preventDefault()}
      >
        {toolbar.map(({ icon: Icon, title, run }, position) => (
          <button
            key={title}
            type="button"
            title={title}
            aria-label={title}
            disabled={!editor}
            onClick={() => editor && run(editor)}
            className={cn(
              "flex size-7 items-center justify-center rounded-md text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-zinc-100",
              activeStates?.buttons[position] && "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300",
            )}
          >
            <Icon size={15} />
          </button>
        ))}
        <HighlightPicker
          editor={editor}
          activeColor={activeStates?.highlight ?? null}
          hasSelection={activeStates?.hasSelection ?? false}
        />
        {onExpand && (
          <button
            type="button"
            title={expandLabel}
            aria-label={expandLabel}
            onClick={onExpand}
            className="ms-auto flex size-7 items-center justify-center rounded-md text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
          >
            <Maximize2 size={14} />
          </button>
        )}
      </div>
      <div className="px-3 py-2">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}

interface RichTextContentProps {
  value: string;
  className?: string;
}

/** Read-only rendering of a note saved by RichTextEditor. */
export function RichTextContent({ value, className }: RichTextContentProps) {
  const { dir } = useI18n();
  const editor = useEditor({
    extensions: extensions(),
    content: value,
    editable: false,
    textDirection: "auto",
    immediatelyRender: false,
    editorProps: {
      attributes: { dir, class: cn("rich-text text-sm", className) },
    },
  });

  useEffect(() => {
    if (editor && editor.getHTML() !== value) editor.commands.setContent(value || "", { emitUpdate: false });
  }, [editor, value]);

  return <EditorContent editor={editor} />;
}

"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import ReactCrop, { type PercentCrop } from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import { Crop, Eraser, PenLine, Undo2 } from "lucide-react";
import { cn } from "@/app/lib/utils";
import { useImagePreview } from "@/components/QuestionFields";
import { useI18n } from "@/app/hooks/useI18n";
import {
  cropToPixels,
  extendStroke,
  penWidths,
  shrinkScale,
  startStroke,
  undoStroke,
  type PenStroke,
} from "@/app/lib/photo-focus";

// → opaque, so the AI can't read what's under it
const PEN_COLOR = "#18181b";
const FULL_CROP: PercentCrop = { unit: "%", x: 0, y: 0, width: 100, height: 100 };

interface PhotoFocusEditorProps {
  file: File;
  onDone: (file: File) => void;
  onCancel: () => void;
}

// Before the AI reads a photo: 1) crop to the point, 2) a thick pen covers
// the text around it. "Use this image" → one JPEG (≤ 6 MB).
export const PhotoFocusEditor = ({ file, onDone, onCancel }: PhotoFocusEditorProps) => {
  const { t } = useI18n();
  // → a data URL (an object URL got revoked by the dev double effect)
  const url = useImagePreview(file);

  const [step, setStep] = useState<"crop" | "pen">("crop");
  const [crop, setCrop] = useState<PercentCrop>(FULL_CROP);
  const imageRef = useRef<HTMLImageElement>(null);

  // The cropped photo, then the strokes drawn on top of it.
  const [base, setBase] = useState<HTMLCanvasElement | null>(null);
  const [strokes, setStrokes] = useState<PenStroke[]>([]);
  const [widthIndex, setWidthIndex] = useState(1);
  const [isExporting, setIsExporting] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);

  const widths = base ? penWidths(base.width, base.height) : null;

  const goToPen = () => {
    const image = imageRef.current;
    if (!image) return;
    const { sx, sy, sw, sh } = cropToPixels(crop, image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = sw;
    canvas.height = sh;
    canvas.getContext("2d")?.drawImage(image, sx, sy, sw, sh, 0, 0, sw, sh);
    setBase(canvas);
    setStrokes([]);
    setStep("pen");
  };

  // → redraw the photo + strokes after every change
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !base) return;
    canvas.width = base.width;
    canvas.height = base.height;
    ctx.drawImage(base, 0, 0);
    ctx.strokeStyle = PEN_COLOR;
    ctx.fillStyle = PEN_COLOR;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const stroke of strokes) {
      const [first, ...rest] = stroke.points;
      if (rest.length === 0) {
        ctx.beginPath();
        ctx.arc(first.x, first.y, stroke.width / 2, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.lineWidth = stroke.width;
      ctx.beginPath();
      ctx.moveTo(first.x, first.y);
      rest.forEach((p) => ctx.lineTo(p.x, p.y));
      ctx.stroke();
    }
  }, [base, strokes]);

  // Screen point → the canvas's own pixels.
  const toCanvas = (event: PointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) * canvas.width) / rect.width,
      y: ((event.clientY - rect.top) * canvas.height) / rect.height,
    };
  };

  const exportImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas || isExporting) return;
    setIsExporting(true);
    const toBlob = (c: HTMLCanvasElement) =>
      new Promise<Blob | null>((resolve) => c.toBlob(resolve, "image/jpeg", 0.9));

    let blob = await toBlob(canvas);
    // → too big: shrink and try again (a few times at most)
    for (let i = 0; blob && shrinkScale(blob.size) < 1 && i < 4; i++) {
      const scale = shrinkScale(blob.size);
      const smaller = document.createElement("canvas");
      smaller.width = Math.max(1, Math.round(canvas.width * scale));
      smaller.height = Math.max(1, Math.round(canvas.height * scale));
      smaller.getContext("2d")?.drawImage(canvas, 0, 0, smaller.width, smaller.height);
      blob = await toBlob(smaller);
    }
    setIsExporting(false);
    if (!blob) return;
    const name = file.name.replace(/\.[^.]+$/, "") + "-focus.jpg";
    onDone(new File([blob], name, { type: "image/jpeg" }));
  };

  const toolClass = (active: boolean) =>
    cn(
      "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition disabled:opacity-40",
      active
        ? "border-indigo-600 bg-indigo-600 text-white dark:border-indigo-500 dark:bg-indigo-600"
        : "border-zinc-200 bg-white text-zinc-700 hover:border-indigo-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
    );

  return (
    <div className="flex flex-col gap-3">
      <p className="rounded-xl bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-200">
        {t("ركّز على المعلومة التي تريد حفظها.", "Focus on the point you want to memorize.")}
      </p>

      {/* Steps */}
      <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
        <span className={cn("flex items-center gap-1", step === "crop" && "font-semibold text-indigo-700 dark:text-indigo-300")}>
          <Crop className="size-3.5" />
          {t("1. قصّ الجزء المهم", "1. Crop the part you need")}
        </span>
        <span aria-hidden>·</span>
        <span className={cn("flex items-center gap-1", step === "pen" && "font-semibold text-indigo-700 dark:text-indigo-300")}>
          <PenLine className="size-3.5" />
          {t("2. غطِّ النص غير المهم", "2. Cover the text you don't need")}
        </span>
      </div>

      {/* → a block, not flex: a flex item would squeeze the image to 0 */}
      <div className="rounded-2xl bg-zinc-100 p-2 text-center dark:bg-zinc-800/60">
        {step === "crop" ? (
          url &&
          <ReactCrop crop={crop} onChange={(_, percent) => setCrop(percent)} keepSelection ruleOfThirds>
            {/* eslint-disable-next-line @next/next/no-img-element -- a local photo */}
            <img ref={imageRef} src={url} alt="" className="max-h-[50vh] w-auto" />
          </ReactCrop>
        ) : (
          <canvas
            ref={canvasRef}
            aria-label={t("الصورة، ارسم فوق النص غير المهم", "The image; draw over the text you don't need")}
            className="inline-block max-h-[50vh] max-w-full cursor-crosshair touch-none rounded-lg"
            onPointerDown={(event) => {
              if (!widths) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              drawing.current = true;
              // → read the point now: React clears currentTarget after the handler
              const at = toCanvas(event);
              const width = widths[widthIndex];
              setStrokes((prev) => startStroke(prev, width, at));
            }}
            onPointerMove={(event) => {
              if (!drawing.current) return;
              const at = toCanvas(event);
              setStrokes((prev) => extendStroke(prev, at));
            }}
            onPointerUp={() => (drawing.current = false)}
            onPointerCancel={() => (drawing.current = false)}
          />
        )}
      </div>

      {step === "pen" && (
        <div className="flex flex-wrap items-center gap-2">
          {[t("رفيع", "Thin"), t("متوسط", "Medium"), t("عريض", "Thick")].map((label, i) => (
            <button
              key={label}
              type="button"
              onClick={() => setWidthIndex(i)}
              aria-pressed={widthIndex === i}
              className={toolClass(widthIndex === i)}
            >
              <span className="rounded-full bg-current" style={{ width: 4 + i * 4, height: 4 + i * 4 }} />
              {label}
            </button>
          ))}
          <button type="button" onClick={() => setStrokes(undoStroke)} disabled={!strokes.length} className={toolClass(false)}>
            <Undo2 className="size-3.5" />
            {t("تراجع", "Undo")}
          </button>
          <button type="button" onClick={() => setStrokes([])} disabled={!strokes.length} className={toolClass(false)}>
            <Eraser className="size-3.5" />
            {t("مسح الكل", "Clear")}
          </button>
        </div>
      )}

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={step === "crop" ? onCancel : () => setStep("crop")}
          className="flex-1 rounded-full border border-zinc-200 px-5 py-2.5 text-sm text-zinc-600 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          {step === "crop" ? t("إلغاء", "Cancel") : t("رجوع", "Back")}
        </button>
        <button
          type="button"
          onClick={step === "crop" ? goToPen : exportImage}
          disabled={isExporting || !url}
          className="flex-1 rounded-full bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50 dark:bg-indigo-700 dark:hover:bg-indigo-800"
        >
          {step === "crop" ? t("التالي", "Next") : t("استخدم هذه الصورة", "Use this image")}
        </button>
      </div>
    </div>
  );
};

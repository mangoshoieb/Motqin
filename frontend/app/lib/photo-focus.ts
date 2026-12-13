// Pure logic for the photo focus editor (crop + thick pen) shown before the
// AI reads a photo. Coordinates are in the cropped image's own pixels.

export interface PenPoint {
  x: number;
  y: number;
}

export interface PenStroke {
  width: number;
  points: PenPoint[];
}

/** A new stroke starts where the pointer went down. */
export const startStroke = (strokes: PenStroke[], width: number, at: PenPoint): PenStroke[] => [
  ...strokes,
  { width, points: [at] },
];

/** The pointer moved: the last stroke gets the point. */
export const extendStroke = (strokes: PenStroke[], at: PenPoint): PenStroke[] => {
  if (strokes.length === 0) return strokes;
  const last = strokes[strokes.length - 1];
  return [...strokes.slice(0, -1), { ...last, points: [...last.points, at] }];
};

export const undoStroke = (strokes: PenStroke[]): PenStroke[] => strokes.slice(0, -1);

/** Three pen widths, from thin to thick, sized to the image (shorter side). */
export const penWidths = (width: number, height: number): [number, number, number] => {
  const side = Math.max(1, Math.min(width, height));
  return [0.025, 0.05, 0.09].map((f) => Math.max(4, Math.round(side * f))) as [number, number, number];
};

export interface PercentRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PixelRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/**
 * The crop frame (percent of the shown image) in the photo's real pixels.
 * → no frame / an empty one means the whole photo
 */
export function cropToPixels(
  crop: PercentRect | null | undefined,
  naturalWidth: number,
  naturalHeight: number
): PixelRect {
  if (!crop || crop.width <= 0 || crop.height <= 0) {
    return { sx: 0, sy: 0, sw: naturalWidth, sh: naturalHeight };
  }
  const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), max);
  const sx = Math.round(clamp((crop.x / 100) * naturalWidth, naturalWidth - 1));
  const sy = Math.round(clamp((crop.y / 100) * naturalHeight, naturalHeight - 1));
  const sw = Math.max(1, Math.min(Math.round((crop.width / 100) * naturalWidth), naturalWidth - sx));
  const sh = Math.max(1, Math.min(Math.round((crop.height / 100) * naturalHeight), naturalHeight - sy));
  return { sx, sy, sw, sh };
}

// The backend takes images up to 6 MB.
export const MAX_IMAGE_BYTES = 6 * 1024 * 1024;

/** How much to shrink a too-big export (1 = keep the size). */
export const shrinkScale = (bytes: number, maxBytes = MAX_IMAGE_BYTES): number =>
  bytes <= maxBytes ? 1 : Math.sqrt(maxBytes / bytes) * 0.9;

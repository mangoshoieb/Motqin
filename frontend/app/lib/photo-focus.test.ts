import { describe, expect, it } from "vitest";
import {
  cropToPixels,
  extendStroke,
  MAX_IMAGE_BYTES,
  penWidths,
  shrinkScale,
  startStroke,
  undoStroke,
} from "./photo-focus";

describe("pen strokes", () => {
  it("starts, extends and undoes strokes", () => {
    let strokes = startStroke([], 10, { x: 1, y: 1 });
    strokes = extendStroke(strokes, { x: 5, y: 5 });
    strokes = startStroke(strokes, 20, { x: 9, y: 9 });

    expect(strokes).toHaveLength(2);
    expect(strokes[0].points).toEqual([{ x: 1, y: 1 }, { x: 5, y: 5 }]);
    expect(strokes[1].width).toBe(20);
    expect(undoStroke(strokes)).toHaveLength(1);
    expect(undoStroke([])).toEqual([]);
  });

  it("ignores a move with no stroke", () => {
    expect(extendStroke([], { x: 1, y: 1 })).toEqual([]);
  });

  it("sizes the three widths to the image", () => {
    expect(penWidths(1000, 2000)).toEqual([25, 50, 90]);
    expect(penWidths(50, 50)).toEqual([4, 4, 5]);
  });
});

describe("cropToPixels", () => {
  it("turns the percent frame into real pixels", () => {
    expect(cropToPixels({ x: 10, y: 20, width: 50, height: 25 }, 2000, 1000)).toEqual({
      sx: 200,
      sy: 200,
      sw: 1000,
      sh: 250,
    });
  });

  it("uses the whole photo with no frame", () => {
    expect(cropToPixels(null, 800, 600)).toEqual({ sx: 0, sy: 0, sw: 800, sh: 600 });
    expect(cropToPixels({ x: 0, y: 0, width: 0, height: 0 }, 800, 600).sw).toBe(800);
  });

  it("keeps the frame inside the photo", () => {
    const r = cropToPixels({ x: 90, y: 90, width: 30, height: 30 }, 100, 100);
    expect(r.sx + r.sw).toBeLessThanOrEqual(100);
    expect(r.sy + r.sh).toBeLessThanOrEqual(100);
  });
});

describe("shrinkScale", () => {
  it("keeps small files and shrinks big ones under the limit", () => {
    expect(shrinkScale(1000)).toBe(1);
    const scale = shrinkScale(MAX_IMAGE_BYTES * 4);
    expect(scale).toBeLessThan(0.5);
    // → the area (and roughly the bytes) shrinks by scale²
    expect(MAX_IMAGE_BYTES * 4 * scale * scale).toBeLessThan(MAX_IMAGE_BYTES);
  });
});

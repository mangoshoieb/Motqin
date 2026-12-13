// The side a text written by a person sits on (like dir="auto"):
// → the first strong letter decides (Arabic / Hebrew → rtl, Latin etc. → ltr)
// → no strong letter (numbers, symbols, empty) → undefined, the page's own side
const RTL_LETTER = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
const STRONG_LETTER = /[A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;

export function textDirOf(text: string | null | undefined): "rtl" | "ltr" | undefined {
  const first = (text ?? "").match(STRONG_LETTER)?.[0];
  if (!first) return undefined;
  return RTL_LETTER.test(first) ? "rtl" : "ltr";
}

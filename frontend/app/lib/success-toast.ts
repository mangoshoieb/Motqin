import { toast, type ExternalToast } from "sonner";
import { successCodeMessage } from "./error-codes";
import { tx } from "./i18n";

// A success reply the user should see a confirmation for carries a success
// code: { success: true, data, code: "goal_deleted" }. The axios interceptor
// hands callers the data alone, so it notes the code here; the screen's own
// confirmation toast (toastSuccess) then shows the server's text for it, in
// the toggle's language, or the screen's text when there's no code. Saves
// that don't confirm anything (autosave, drag and drop) stay quiet as before.

const FRESH_MS = 4000;
let last: { code: string; at: number } | null = null;

export const noteSuccessCode = (code: string) => {
  last = { code, at: Date.now() };
};

/** The latest success code, if it came in just now; read once. */
export const takeSuccessCode = (): string | undefined => {
  const fresh = last && Date.now() - last.at < FRESH_MS ? last.code : undefined;
  last = null;
  return fresh;
};

/**
 * A confirmation toast: the latest success code's text, or ours.
 * toastSuccess("تم الحفظ", "Saved") / toastSuccess({ ar, en }).
 */
export function toastSuccess(
  ar: string | { ar: string; en: string },
  en?: string,
  options?: ExternalToast,
) {
  const fromServer = successCodeMessage(takeSuccessCode());
  return toast.success(fromServer ?? tx(ar, en), options);
}

import { cookies } from "next/headers";
import { isAppLanguage, LANGUAGE_COOKIE, type AppLanguage } from "./i18n";

/** The interface language on the server, from the cookie the toggle writes. */
export const serverLanguage = async (): Promise<AppLanguage> => {
  const saved = (await cookies()).get(LANGUAGE_COOKIE)?.value;
  return isAppLanguage(saved) ? saved : "ar";
};

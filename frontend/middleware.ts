import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { LANGUAGE_COOKIE, LANGUAGE_QUERY, languageFromQuery } from "./app/lib/i18n";

// ?lang= from the app → the language cookie, for this request (the layout
// renders in it) and the next ones. The page then drops ?lang (I18nProvider).
function withQueryLanguage(request: NextRequest, response: NextResponse) {
  const lang = languageFromQuery(request.nextUrl.searchParams.get(LANGUAGE_QUERY));
  if (lang) {
    response.cookies.set(LANGUAGE_COOKIE, lang, { path: "/", maxAge: 31536000, sameSite: "lax" });
  }
  return response;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const queryLang = languageFromQuery(request.nextUrl.searchParams.get(LANGUAGE_QUERY));
  if (queryLang) request.cookies.set(LANGUAGE_COOKIE, queryLang);

//   const isLoggedIn = request.cookies.get("auth-token");
  const isLoggedIn = true

  const isAuthPage =
    pathname.startsWith("/signin") ||
    pathname.startsWith("/signup");

  // 🔒 Not logged in → block protected routes
  if (!isLoggedIn && !isAuthPage) {
    return withQueryLanguage(request, NextResponse.redirect(new URL("/signin", request.url)));
  }

  // 🔁 Logged in → block auth pages
  if (isLoggedIn && isAuthPage) {
    return withQueryLanguage(request, NextResponse.redirect(new URL("/dashboard", request.url)));
  }

  // → pass the changed cookie on to the page render
  return withQueryLanguage(request, NextResponse.next({ request }));
}

export const config = {
  matcher: [
    "/((?!_next|favicon.ico|images|icons).*)",
  ],
};

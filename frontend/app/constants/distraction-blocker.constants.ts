import { IconType } from "react-icons";
import {
  FaChrome,
  FaDiscord,
  FaFacebook,
  FaFacebookMessenger,
  FaInstagram,
  FaMapLocationDot,
  FaSnapchat,
  FaSpotify,
  FaTelegram,
  FaTiktok,
  FaWhatsapp,
  FaXTwitter,
  FaYoutube,
} from "react-icons/fa6";
import { LookupItem } from "../types/lookup.types";
import { tx } from "@/app/lib/i18n";

const BASE = "/distraction-blocker";

export const BLOCKER_ROUTES = {
  SETTINGS: `${BASE}/settings`,
  SCHEDULES: `${BASE}/schedules`,
  SCHEDULE: (id: number) => `${BASE}/schedules/${id}`,
  // A code shows on the lock-holding mentor's page for 10 minutes; entering
  // it opens the locked settings for 15.
  UNLOCK_REQUEST: "/mentorship/blocker-unlock/request",
  UNLOCK_VERIFY: "/mentorship/blocker-unlock/verify",
};

export const BLOCKER_LIMITS = {
  APPS: 200,
  WEBSITES: 200,
  ENTRY_LENGTH: 255,
};

// GET /lookups/week-days as it ships — used until the lookup arrives, or if
// it fails, so the day picker never waits on it.
export const WEEK_DAYS_FALLBACK: LookupItem[] = [
  { value: 6, key: "Saturday", nameAr: "السبت", nameEn: "Saturday" }, // i18n-ok
  { value: 0, key: "Sunday", nameAr: "الأحد", nameEn: "Sunday" }, // i18n-ok
  { value: 1, key: "Monday", nameAr: "الاثنين", nameEn: "Monday" }, // i18n-ok
  { value: 2, key: "Tuesday", nameAr: "الثلاثاء", nameEn: "Tuesday" }, // i18n-ok
  { value: 3, key: "Wednesday", nameAr: "الأربعاء", nameEn: "Wednesday" }, // i18n-ok
  { value: 4, key: "Thursday", nameAr: "الخميس", nameEn: "Thursday" }, // i18n-ok
  { value: 5, key: "Friday", nameAr: "الجمعة", nameEn: "Friday" }, // i18n-ok
];

// Friendly names for the package ids students allow most. The phone sends
// raw ids; anything not listed here shows its id as-is. `darkColor` exists
// because TikTok's and X's brand black disappears on a dark background.
export const KNOWN_APPS: Record<
  string,
  { name: string; Icon: IconType; color: string; darkColor?: string }
> = {
  "com.whatsapp": { get name() { return tx("واتساب", "WhatsApp"); }, Icon: FaWhatsapp, color: "#25D366" },
  "com.whatsapp.w4b": { get name() { return tx("واتساب للأعمال", "WhatsApp Business"); }, Icon: FaWhatsapp, color: "#25D366" },
  "org.telegram.messenger": { get name() { return tx("تلغرام", "Telegram"); }, Icon: FaTelegram, color: "#26A5E4" },
  "com.facebook.katana": { get name() { return tx("فيسبوك", "Facebook"); }, Icon: FaFacebook, color: "#1877F2" },
  "com.facebook.orca": { get name() { return tx("ماسنجر", "Messenger"); }, Icon: FaFacebookMessenger, color: "#0084FF" },
  "com.instagram.android": { get name() { return tx("إنستغرام", "Instagram"); }, Icon: FaInstagram, color: "#E4405F" },
  "com.zhiliaoapp.musically": {
    get name() { return tx("تيك توك", "TikTok"); },
    Icon: FaTiktok,
    color: "#111111",
    darkColor: "#F1F1F1",
  },
  "com.snapchat.android": { get name() { return tx("سناب شات", "Snapchat"); }, Icon: FaSnapchat, color: "#E5B800" },
  "com.twitter.android": {
    get name() { return tx("إكس (تويتر)", "X (Twitter)"); },
    Icon: FaXTwitter,
    color: "#111111",
    darkColor: "#F1F1F1",
  },
  "com.google.android.youtube": { get name() { return tx("يوتيوب", "YouTube"); }, Icon: FaYoutube, color: "#FF0000" },
  "com.google.android.apps.maps": {
    get name() { return tx("خرائط جوجل", "Google Maps"); },
    Icon: FaMapLocationDot,
    color: "#34A853",
  },
  "com.android.chrome": { get name() { return tx("كروم", "Chrome"); }, Icon: FaChrome, color: "#4285F4" },
  "com.discord": { get name() { return tx("ديسكورد", "Discord"); }, Icon: FaDiscord, color: "#5865F2" },
  "com.spotify.music": { get name() { return tx("سبوتيفاي", "Spotify"); }, Icon: FaSpotify, color: "#1DB954" },
};

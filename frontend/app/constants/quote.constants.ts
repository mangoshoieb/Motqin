import { ReactionType } from "../types/quote.types";
import { tx } from "@/app/lib/i18n";

export const QUOTE_API_ROUTES = {
  TODAY: "/quotes/today",
  COMMENTS: "/quotes/comment",
  COMMENT_BY_ID: (id: number) => `/quotes/comment/${id}`,
  REPORT_COMMENT: "/quotes/comments/report",
  REACTIONS: "/quotes/react-to",
  REACTION_BY_QUOTE: (quoteId: number) => `/quotes/reactions/${quoteId}`,
  QUOTE_REACTIONS: (quoteId: number) => `/quotes/${quoteId}/reactions`,
  MY_STATS: "/quotes/my-stats",
  ACADEMIC_DAY: "/quotes/academic-day",
};

// reactionType -> emoji/label mapping. The backend enum (1-5) isn't labeled
// in swagger yet, so this is a placeholder pending confirmation.
export const reactionOptions: { type: ReactionType; emoji: string; label: string }[] = [
  { type: 1, emoji: "👍", get label() { return tx("مفيد", "Helpful"); } },
  { type: 2, emoji: "❤️", get label() { return tx("ألهمني", "Inspiring"); } },
  { type: 3, emoji: "🔥", get label() { return tx("بحماس", "Motivating"); } },
  { type: 4, emoji: "👏", get label() { return tx("رائع", "Great"); } },
  { type: 5, emoji: "😢", get label() { return tx("مؤثر", "Moving"); } },
];

"use client";

import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/app/hooks/useI18n";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CalendarCheck,
  Check,
  LucideIcon,
  ShieldOff,
  Trophy,
} from "lucide-react";
import { useHomeFeatureStats } from "@/app/hooks/useHomeFeatureStats";
import { HomeFeatureStats } from "@/app/types/home.types";
import { tx, isEnglish } from "@/app/lib/i18n";

// Canvas matches the reference design's own composition, translated so its
// bounding box starts near the origin (original design used a 1440x950 page
// with the puzzle occupying roughly x:[222,1368] y:[206,703] — every
// coordinate below has that (222, 206) offset subtracted out so the shapes
// can be reused verbatim instead of re-derived).
const CANVAS_WIDTH = 1146;
const CANVAS_HEIGHT = 497;

// How many glowing pulses travel each connector at once, and how long one
// full lap takes — pulses are evenly spaced within that duration so a new
// one sets off just as the loop would otherwise start feeling empty.
// Hovering a piece swaps its own connector to the faster/denser numbers.
const PULSES_PER_CONNECTOR = 3;
const PULSE_DURATION_SECONDS = 8;
const PULSES_PER_CONNECTOR_HOVER = 3;
const PULSE_DURATION_SECONDS_HOVER = 3.5;

// Hovering المسابقات, منع المشتتات or متقن grows it by 15% out from its own
// corner of the puzzle; the planner grows by 10% from its middle (it's
// already the biggest piece). The other pieces shrink and shift to make
// room (see the layouts below).
const HOVER_GROWTH = 1.15;
const PLANNER_HOVER_GROWTH = 1.1;

const LAYOUT_MS = 500;
// Ease-out with a soft landing.
const easeOut = (t: number) => 1 - (1 - t) ** 5;

function getPulseBeginTimes(
  baseDelay: string,
  count: number,
  duration: number
): string[] {
  const base = parseFloat(baseDelay) || 0;
  const stagger = duration / count;
  return Array.from({ length: count }, (_, i) => `${base + i * stagger}s`);
}

type StatKey = keyof HomeFeatureStats;
type PieceId = "planner" | "competitions" | "blocker" | "quiz";
type SatelliteId = Exclude<PieceId, "planner">;

interface Feature {
  id: PieceId;
  statKey: StatKey;
  // Where the icon/title/description sit — the piece's main rectangular
  // body, excluding its bump/socket geometry so text doesn't collide with it.
  contentBounds: { x0: number; y0: number; x1: number; y1: number };
  title: string;
  description: string;
  // Shown on the phone cards.
  features: string[];
  icon: LucideIcon;
  href: string;
  gradientFrom: string;
  gradientTo: string;
}

interface PuzzlePiece extends Feature {
  id: SatelliteId;
  shimmerDelay: string;
  // Light tint of the piece color for its connector while hovered — soft
  // enough not to shout over the planner.
  connectorGlow: string;
  // Connector trace from this piece's joint, looping through the planner's
  // interior and back into this same piece. Every number carries its
  // owner — b: this piece's body, o: its bump (or strip), h: the planner —
  // so the trace follows each part as the layout changes (see
  // connectorPath).
  connector: string;
  connectorBeginDelay: string;
}

const planner: Feature = {
  id: "planner",
  statKey: "planner",
  contentBounds: { x0: 314, y0: 80, x1: 876, y1: 423 },
  get title() { return tx("المخطط", "Planner"); },
  get description() { return tx("خطط لجلسات مذاكرتك وتابع تقدمك اليومي", "Plan your study sessions and follow your daily progress"); },
  get features() {
    return isEnglish()
      ? ["A weekly plan made by AI or by hand", "Daily timed sessions and spaced reviews", "Follow what you did day by day"]
      : ["خطة أسبوعية بالذكاء الاصطناعي أو يدويًا", "جلسات يومية بمؤقت ومراجعات متباعدة", "تابع ما أنجزته يومًا بيوم"]; // i18n-ok
  },
  icon: CalendarCheck,
  href: "/planner/today",
  gradientFrom: "#3b82f6",
  gradientTo: "#1d4ed8",
};

const pieces: PuzzlePiece[] = [
  {
    id: "competitions",
    statKey: "competitions",
    contentBounds: { x0: 20, y0: 80, x1: 266, y1: 423 },
    get title() { return tx("المسابقات", "Competitions"); },
    get description() { return tx("نافس أصدقاءك وتصدر لوحة الترتيب", "Compete with your friends and top the leaderboard"); },
    get features() {
      return isEnglish()
        ? ["Compete with classmates in live quizzes", "Top the leaderboard and collect points"]
        : ["نافس زملاءك في اختبارات مباشرة", "تصدّر لوحة الترتيب واجمع النقاط"]; // i18n-ok
    },
    icon: Trophy,
    href: "/competitions",
    gradientFrom: "#fbbf24",
    gradientTo: "#d97706",
    shimmerDelay: "0s",
    connectorGlow: "#fde68a",
    connector: "M 112.5b 88.5b V 193h L 728h 191.124h V 308h H 112.5b V 402.5b",
    connectorBeginDelay: "0s",
  },
  {
    id: "blocker",
    statKey: "blocker",
    contentBounds: { x0: 883.5, y0: 0, x1: 1146, y1: 198 },
    get title() { return tx("منع المشتتات", "Distraction blocker"); },
    get description() { return tx("احجب التطبيقات المشتتة أثناء المذاكرة", "Block distracting apps while you study"); },
    get features() {
      return isEnglish()
        ? ["Block distracting apps on your phone", "Automatic blocking schedules at study time"]
        : ["احجب التطبيقات المشتتة على هاتفك", "جداول حجب تلقائية وقت المذاكرة"]; // i18n-ok
    },
    icon: ShieldOff,
    href: "/focus",
    gradientFrom: "#ef4444",
    gradientTo: "#b91c1c",
    shimmerDelay: "1.5s",
    connectorGlow: "#fecaca",
    connector:
      "M 1100b 41.5o H 816o V 110h H 389.5h V 368h H 731h C 731h 339h 761.6h 283h 816o 283h V 132o H 1100b",
    connectorBeginDelay: "2s",
  },
  {
    id: "quiz",
    statKey: "quiz",
    contentBounds: { x0: 883.5, y0: 339, x1: 1146, y1: 497 },
    get title() { return tx("متقن", "Motqin"); },
    get description() { return tx("قيّم مستواك بأسئلة تفاعلية", "Gauge your level with interactive questions"); },
    get features() {
      return isEnglish()
        ? ["Interactive questions for every subject and lesson", "Find your weak spots from your results"]
        : ["أسئلة تفاعلية لكل مادة ودرس", "اعرف نقاط ضعفك من نتائجك"]; // i18n-ok
    },
    icon: BookOpen,
    href: "/subjects",
    gradientFrom: "#34d399",
    gradientTo: "#0f766e",
    shimmerDelay: "3s",
    connectorGlow: "#a7f3d0",
    connector:
      "M 1106.5b 462.5o H 822.5o V 394h H 396h V 136h H 737.5h C 735.5h 165.5h 768.1h 221h 822.5o 221h V 372o H 1106.5b",
    connectorBeginDelay: "3s",
  },
];

// Phone order: the hub first, then the satellites.
const allFeatures: Feature[] = [planner, ...pieces];

// ---- live numbers -----------------------------------------------------------

// "21:00" → "9 م", "08:30" → "8:30 ص".
const formatClock = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  if (Number.isNaN(h)) return hhmm;
  const hour12 = h % 12 || 12;
  return `${hour12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? tx("ص", "AM") : tx("م", "PM")}`;
};

// One short line per piece from the student's own numbers, or null when
// there's nothing to show.
function statText(key: StatKey, stats: HomeFeatureStats | undefined): string | null {
  if (!stats) return null;
  switch (key) {
    case "planner": {
      const s = stats.planner;
      if (!s) return null;
      if (s.todaySessions === 0) return tx("لا جلسات اليوم", "No sessions today");
      return tx(`أنجزت ${s.completedSessions} من ${s.todaySessions} جلسات اليوم`, `${s.completedSessions} of ${s.todaySessions} sessions done today`);
    }
    case "competitions": {
      const rank = stats.competitions?.rank;
      return rank ? tx(`ترتيبك #${rank}`, `Your rank #${rank}`) : stats.competitions ? tx("لم تشارك بعد", "Not joined yet") : null;
    }
    case "quiz": {
      const score = stats.quiz?.lastScorePercent;
      return score != null ? tx(`آخر نتيجة ${score}%`, `Last score ${score}%`) : stats.quiz ? tx("ابدأ أول اختبار", "Take your first quiz") : null;
    }
    case "blocker": {
      const s = stats.blocker;
      if (!s) return null;
      return s.activeUntil ? tx(`مفعّل حتى ${formatClock(s.activeUntil)}`, `On until ${formatClock(s.activeUntil)}`) : tx("غير مفعّل الآن", "Off right now");
    }
  }
}

function StatChip({ text, className = "" }: { text: string; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-white/20 px-3 py-1 text-xs font-semibold backdrop-blur-sm ${className}`}
    >
      <span className="size-1.5 rounded-full bg-white" />
      {text}
    </span>
  );
}

// ---- puzzle geometry ----------------------------------------------------------
// Every shape and connector is drawn from the reference design's numbers
// (canvas units) run through the current layout, so pieces can resize
// without their round bumps turning into ovals and without the connectors
// coming apart at the joints.
//
// A layout gives each piece a map for its body — x' = s·x + t per axis — and
// one even scale, u, for its bump (and, on the right, the strip that runs
// over/under the planner). The bump scales around the point where it meets
// the body (JOINTS), so it always stays attached.

interface Axis {
  s: number;
  t: number;
}
interface PieceMap {
  x: Axis;
  y: Axis;
  u: number;
}
type Layout = Record<PieceId, PieceMap>;
interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const at = (a: Axis, v: number) => a.s * v + a.t;
const IDENTITY: Axis = { s: 1, t: 0 };
// Scales by f around the point c.
const scaleFrom = (c: number, f: number): Axis => ({ s: f, t: c - c * f });
// Maps the interval [a, b] onto [a2, b2].
const intervalMap = (a: number, b: number, a2: number, b2: number): Axis => {
  const s = (b2 - a2) / (b - a);
  return { s, t: a2 - a * s };
};

const JOINTS: Record<SatelliteId, { x: number; y: number }> = {
  competitions: { x: 255, y: 246.5 },
  blocker: { x: 883.5, y: 69.5 },
  quiz: { x: 883.5, y: 427.5 },
};

// Each satellite's bump, and the ring of page background around it where
// it sits in the planner's socket.
const BUMPS: Record<SatelliteId, { cx: number; cy: number; r: number; ring: number }> = {
  competitions: { cx: 249.5, cy: 246.5, r: 72.5, ring: 10 },
  blocker: { cx: 824, cy: 123.5, r: 62.5, ring: 6.5 },
  quiz: { cx: 824, cy: 373.5, r: 62.5, ring: 6.5 },
};

type Owner = "body" | "bump" | "hub";

// Where a design coordinate of piece `id` lands in the given layout.
function place(L: Layout, id: PieceId, owner: Owner, axis: "x" | "y", v: number) {
  if (owner === "hub") return at(L.planner[axis], v);
  if (owner === "body" || id === "planner") return at(L[id][axis], v);
  const joint = JOINTS[id][axis];
  return at(L[id][axis], joint) + (v - joint) * L[id].u;
}

const bodyBox = (L: Layout, id: PieceId, b: Box): Box => ({
  x0: place(L, id, "body", "x", b.x0),
  y0: place(L, id, "body", "y", b.y0),
  x1: place(L, id, "body", "x", b.x1),
  y1: place(L, id, "body", "y", b.y1),
});

function bumpOf(L: Layout, id: SatelliteId) {
  const b = BUMPS[id];
  const u = L[id].u;
  return {
    cx: place(L, id, "bump", "x", b.cx),
    cy: place(L, id, "bump", "y", b.cy),
    r: b.r * u,
    socket: (b.r + b.ring) * u,
  };
}

const RX = 9;
const n = (v: number) => Math.round(v * 100) / 100;
// A rounded corner ending at (x, y), turning clockwise or not.
const corner = (x: number, y: number, clockwise = true) =>
  `A${RX} ${RX} 0 0 ${clockwise ? 1 : 0} ${n(x)} ${n(y)}`;
// Half the chord of a circle of radius r at distance d from its center.
const halfChord = (r: number, d: number) => Math.sqrt(Math.max(r * r - d * d, 0));

const plannerBox = (L: Layout) => bodyBox(L, "planner", { x0: 264, y0: 73, x1: 876, y1: 423 });

function piecePath(L: Layout, id: SatelliteId): string {
  const { cx, cy, r } = bumpOf(L, id);

  if (id === "competitions") {
    // Rounded rectangle with the bump on its right edge.
    const { x0, y0, x1, y1 } = bodyBox(L, id, { x0: 0, y0: 73, x1: 255, y1: 423 });
    const h = halfChord(r, x1 - cx);
    return [
      `M${n(x1 - RX)} ${n(y0)}`,
      corner(x1, y0 + RX),
      `V${n(cy - h)}`,
      `A${n(r)} ${n(r)} 0 0 1 ${n(x1)} ${n(cy + h)}`,
      `V${n(y1 - RX)}`,
      corner(x1 - RX, y1),
      `H${n(x0 + RX)}`,
      corner(x0, y1 - RX),
      `V${n(y0 + RX)}`,
      corner(x0 + RX, y0),
      "Z",
    ].join(" ");
  }

  // The right column: a body, a strip running along the planner's top (or
  // bottom) edge, and the bump in the corner between them.
  const top = id === "blocker";
  const { x0, y0, x1, y1 } = bodyBox(
    L,
    id,
    top ? { x0: 883.5, y0: 0, x1: 1146, y1: 198 } : { x0: 883.5, y0: 299, x1: 1146, y1: 497 },
  );
  const stripX = place(L, id, "bump", "x", 766);
  const stripY = place(L, id, "bump", "y", JOINTS[id].y);
  const onBody = halfChord(r, x0 - cx);
  const onStrip = cx - halfChord(r, stripY - cy);

  if (top) {
    return [
      `M${n(x1 - RX)} ${n(y0)}`,
      corner(x1, y0 + RX),
      `V${n(y1 - RX)}`,
      corner(x1 - RX, y1),
      `H${n(x0)}`,
      `V${n(cy + onBody)}`,
      `A${n(r)} ${n(r)} 0 1 1 ${n(onStrip)} ${n(stripY)}`,
      `H${n(stripX)}`,
      `V${n(y0 + RX)}`,
      corner(stripX + RX, y0),
      "Z",
    ].join(" ");
  }
  return [
    `M${n(x1 - RX)} ${n(y1)}`,
    corner(x1, y1 - RX, false),
    `V${n(y0 + RX)}`,
    corner(x1 - RX, y0, false),
    `H${n(x0)}`,
    `V${n(cy - onBody)}`,
    `A${n(r)} ${n(r)} 0 1 0 ${n(onStrip)} ${n(stripY)}`,
    `H${n(stripX)}`,
    `V${n(y1 - RX)}`,
    corner(stripX + RX, y1, false),
    "Z",
  ].join(" ");
}

// A connector spec ("M 1100b 41.5o H 816o …") drawn in the given layout.
const OWNERS = { b: "body", o: "bump", h: "hub" } as const;
function connectorPath(spec: string, L: Layout, id: SatelliteId) {
  let command = "";
  let index = 0;
  return spec
    .trim()
    .split(/\s+/)
    .map((token) => {
      if (/^[A-Z]$/.test(token)) {
        command = token;
        index = 0;
        return token;
      }
      const axis = command === "H" ? "x" : command === "V" ? "y" : index++ % 2 === 0 ? "x" : "y";
      const owner = OWNERS[token.slice(-1) as keyof typeof OWNERS];
      return n(place(L, id, owner, axis, parseFloat(token)));
    })
    .join(" ");
}

// ---- hover layouts ------------------------------------------------------------

const REST: Layout = {
  planner: { x: IDENTITY, y: IDENTITY, u: 1 },
  competitions: { x: IDENTITY, y: IDENTITY, u: 1 },
  blocker: { x: IDENTITY, y: IDENTITY, u: 1 },
  quiz: { x: IDENTITY, y: IDENTITY, u: 1 },
};

// منع المشتتات / متقن: the right column widens leftward from the page edge,
// and the planner and المسابقات squeeze into the width that's left. In the
// column, the hovered piece grows from its page edge (down for منع المشتتات,
// up for متقن) and the gap plus the other piece share the rest of the
// height. The other piece keeps the column's width so both still meet the
// planner, and the planner stays tucked between the two strips.
function rightColumnHovered(hovered: "blocker" | "quiz"): Layout {
  const column = scaleFrom(CANVAS_WIDTH, HOVER_GROWTH);
  const left = scaleFrom(0, at(column, 883.5) / 883.5);
  const shrunk = (CANVAS_HEIGHT - 198 * HOVER_GROWTH) / (CANVAS_HEIGHT - 198);
  const blockerY = scaleFrom(0, hovered === "blocker" ? HOVER_GROWTH : shrunk);
  const quizY = scaleFrom(CANVAS_HEIGHT, hovered === "quiz" ? HOVER_GROWTH : shrunk);
  const main = intervalMap(73, 423, at(blockerY, 73), at(quizY, 423));
  const mainU = Math.min(left.s, main.s);
  return {
    planner: { x: left, y: main, u: mainU },
    competitions: { x: left, y: main, u: mainU },
    blocker: { x: column, y: blockerY, u: hovered === "blocker" ? HOVER_GROWTH : shrunk },
    quiz: { x: column, y: quizY, u: hovered === "quiz" ? HOVER_GROWTH : shrunk },
  };
}

// المسابقات: grows rightward and evenly up and down from its middle; the
// rest of the puzzle shrinks as one, kept against the page's right edge.
function competitionsHovered(): Layout {
  const plannerLeft = 255 * HOVER_GROWTH + (264 - 255);
  const k = (CANVAS_WIDTH - plannerLeft) / (CANVAS_WIDTH - 264);
  const others: PieceMap = {
    x: scaleFrom(CANVAS_WIDTH, k),
    y: scaleFrom(CANVAS_HEIGHT / 2, k),
    u: k,
  };
  return {
    competitions: { x: scaleFrom(0, HOVER_GROWTH), y: scaleFrom(248, HOVER_GROWTH), u: HOVER_GROWTH },
    planner: others,
    blocker: others,
    quiz: others,
  };
}

// المخطط: grows from its middle in every direction and pushes the others
// out toward the edges. They only get narrower — المسابقات against the left
// edge, منع المشتتات and متقن against the right — and keep their height;
// their bumps shrink with the width so they stay round. منع المشتتات and
// متقن also slide up/down to stay tucked against the planner's top and
// bottom (poking slightly past the puzzle's edges).
function plannerHovered(): Layout {
  const x = scaleFrom(570, PLANNER_HOVER_GROWTH);
  const y = scaleFrom(248, PLANNER_HOVER_GROWTH);
  // The gaps between the planner and its neighbors stay as designed.
  const competitionsRight = at(x, 264) - (264 - 255);
  const columnLeft = at(x, 876) + (883.5 - 876);
  const kc = competitionsRight / 255;
  const kr = (CANVAS_WIDTH - columnLeft) / (CANVAS_WIDTH - 883.5);
  const blockerShift = at(y, 73) - 73;
  const quizShift = at(y, 423) - 423;
  return {
    planner: { x, y, u: PLANNER_HOVER_GROWTH },
    competitions: { x: scaleFrom(0, kc), y: IDENTITY, u: kc },
    blocker: { x: scaleFrom(CANVAS_WIDTH, kr), y: { s: 1, t: blockerShift }, u: kr },
    quiz: { x: scaleFrom(CANVAS_WIDTH, kr), y: { s: 1, t: quizShift }, u: kr },
  };
}

const LAYOUTS: Record<PieceId | "rest", Layout> = {
  rest: REST,
  planner: plannerHovered(),
  competitions: competitionsHovered(),
  blocker: rightColumnHovered("blocker"),
  quiz: rightColumnHovered("quiz"),
};

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixAxis = (a: Axis, b: Axis, t: number): Axis => ({ s: mix(a.s, b.s, t), t: mix(a.t, b.t, t) });
function mixLayouts(a: Layout, b: Layout, t: number): Layout {
  const out = {} as Layout;
  for (const id of Object.keys(b) as PieceId[]) {
    out[id] = { x: mixAxis(a[id].x, b[id].x, t), y: mixAxis(a[id].y, b[id].y, t), u: mix(a[id].u, b[id].u, t) };
  }
  return out;
}

// Glides from wherever the puzzle is now to `target`, frame by frame —
// every shape and connector is redrawn from the in-between layout, so they
// all move together.
function useAnimatedLayout(target: Layout): Layout {
  const [layout, setLayout] = useState(target);
  const shown = useRef(target);

  useEffect(() => {
    const from = shown.current;
    if (from === target) return;
    const instant = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = instant ? 1 : Math.min(1, (now - start) / LAYOUT_MS);
      const next = t === 1 ? target : mixLayouts(from, target, easeOut(t));
      shown.current = next;
      setLayout(next);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  return layout;
}

// ---- desktop puzzle ---------------------------------------------------------

function PieceGradients() {
  return (
    <>
      {allFeatures.map((piece) => (
        <linearGradient
          key={piece.id}
          id={`grad-${piece.id}`}
          x1="0%"
          y1="0%"
          x2="100%"
          y2="100%"
        >
          <stop offset="0%" stopColor={piece.gradientFrom} />
          <stop offset="100%" stopColor={piece.gradientTo} />
        </linearGradient>
      ))}
    </>
  );
}

function PieceContent({
  piece,
  stat,
  isHovered,
  box,
  scale,
  mirrored,
  onFocusChange,
}: {
  piece: Feature;
  stat: string | null;
  isHovered: boolean;
  box: Box;
  scale: number;
  /** English: the puzzle is flipped, so the box is placed from the other edge. */
  mirrored: boolean;
  onFocusChange: (focused: boolean) => void;
}) {
  const Icon = piece.icon;

  return (
    // The mouse goes through to the shape underneath (it handles hover and
    // clicks), so a piece's text never steals the hover from a grown piece.
    // The link is still there for the keyboard.
    <Link
      href={piece.href}
      aria-label={`${piece.title}: ${piece.description}`}
      onFocus={() => onFocusChange(true)}
      onBlur={() => onFocusChange(false)}
      className="pointer-events-none absolute rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-white/80"
      style={{
        left: `${((mirrored ? CANVAS_WIDTH - box.x1 : box.x0) / CANVAS_WIDTH) * 100}%`,
        top: `${(box.y0 / CANVAS_HEIGHT) * 100}%`,
        width: `${((box.x1 - box.x0) / CANVAS_WIDTH) * 100}%`,
        height: `${((box.y1 - box.y0) / CANVAS_HEIGHT) * 100}%`,
        // Above every shape; the hovered piece's text above the rest.
        zIndex: isHovered ? 6 : 5,
      }}
    >
      <div
        className="flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center text-white xl:gap-2.5 xl:px-6"
        style={{ transform: `scale(${scale})` }}
      >
        <div className="flex max-w-full items-center gap-2.5">
          {/* Wraps when a title is wider than its piece (e.g. "Distraction blocker"). */}
          <h3 className="min-w-0 text-balance text-lg font-bold leading-tight xl:text-2xl">
            {piece.title}
          </h3>
          <span
            className={`flex size-9 shrink-0 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm transition-transform duration-300 xl:size-10 ${
              isHovered ? "scale-110 rotate-6" : ""
            }`}
          >
            <Icon className="size-5" />
          </span>
        </div>

        {/* The student's own number. */}
        {stat && <StatChip text={stat} />}
      </div>
    </Link>
  );
}

function Puzzle({ stats }: { stats: HomeFeatureStats | undefined }) {
  const router = useRouter();
  // The layout is drawn for Arabic (competitions on the left, the blocker and
  // Motqin on the right). In English the whole puzzle is mirrored: every
  // shape layer is flipped and each text box is placed from the other edge,
  // while the text itself stays readable.
  const { isEn } = useI18n();
  const [hoveredId, setHoveredId] = useState<PieceId | null>(null);
  const layout = useAnimatedLayout(LAYOUTS[hoveredId ?? "rest"]);

  const hover = (id: PieceId) => (hovering: boolean) =>
    setHoveredId((current) => (hovering ? id : current === id ? null : current));

  const isPlannerHovered = hoveredId === planner.id;
  const plannerRect = plannerBox(layout);
  const paths = Object.fromEntries(
    pieces.map((piece) => [piece.id, piecePath(layout, piece.id)]),
  ) as Record<SatelliteId, string>;
  const contentBox = (piece: Feature) => bodyBox(layout, piece.id, piece.contentBounds);

  const shadow = (piece: Feature) =>
    hoveredId === piece.id
      ? `drop-shadow(0 18px 32px ${piece.gradientTo}88)`
      : `drop-shadow(0 8px 20px ${piece.gradientTo}55)`;

  const shine = (box: Box, delay: string) => (
    <rect
      x={box.x0 - 260}
      y={box.y0 - 60}
      width={140}
      height={box.y1 - box.y0 + 120}
      fill="url(#shine-gradient)"
      style={{ animation: "magic-shine 5s ease-in-out infinite", animationDelay: delay }}
    />
  );

  // Each piece gets its own full-canvas SVG layer so the hovered one can be
  // raised with z-index. Layers ignore the pointer; only the shapes take it.
  const layer = (id: string, zIndex: number, children: React.ReactNode) => (
    <svg
      key={id}
      viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}
      preserveAspectRatio="none"
      overflow="visible"
      className="pointer-events-none absolute inset-0 h-full w-full"
      style={{ zIndex, transform: isEn ? "scaleX(-1)" : undefined }}
      aria-hidden
    >
      {children}
    </svg>
  );

  // Planner first, satellites over it (they overlap its edges to interlock);
  // a hovered satellite above all of them. The planner stays underneath
  // even when hovered, so its neighbors' bumps keep showing in its sockets.
  const zOf = (id: PieceId, base: number) => (hoveredId === id && id !== planner.id ? 3 : base);

  const shapeProps = (piece: Feature) => ({
    onMouseEnter: () => hover(piece.id)(true),
    onMouseLeave: () => hover(piece.id)(false),
    onClick: () => router.push(piece.href),
    className: "pointer-events-auto cursor-pointer",
  });

  // The mask reaches well past the canvas — a grown piece pokes out of it.
  const maskArea = {
    x: -CANVAS_WIDTH,
    y: -CANVAS_HEIGHT,
    width: CANVAS_WIDTH * 3,
    height: CANVAS_HEIGHT * 3,
  };

  return (
    <div className="relative w-full" style={{ aspectRatio: `${CANVAS_WIDTH} / ${CANVAS_HEIGHT}` }}>
      {/* Shared gradients, clip shapes and the planner's sockets. */}
      <svg className="absolute h-0 w-0" aria-hidden>
        <defs>
          <PieceGradients />
          <linearGradient id="shine-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="white" stopOpacity="0" />
            <stop offset="50%" stopColor="white" stopOpacity="0.35" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </linearGradient>
          <clipPath id="clip-planner">
            <rect
              x={plannerRect.x0}
              y={plannerRect.y0}
              width={plannerRect.x1 - plannerRect.x0}
              height={plannerRect.y1 - plannerRect.y0}
              rx={RX}
            />
          </clipPath>
          {pieces.map((piece) => (
            <clipPath key={piece.id} id={`clip-${piece.id}`}>
              <path d={paths[piece.id]} />
            </clipPath>
          ))}
          {/* Round holes in the planner around each bump, so the ring
              between bump and socket is the real page background (a
              painted ring never quite matched its gradient). */}
          <mask id="planner-sockets" maskUnits="userSpaceOnUse" {...maskArea}>
            <rect {...maskArea} fill="white" />
            {pieces.map((piece) => {
              const bump = bumpOf(layout, piece.id);
              return <circle key={piece.id} cx={bump.cx} cy={bump.cy} r={bump.socket} fill="black" />;
            })}
          </mask>
        </defs>
      </svg>

      {/* planner — plain rectangle, the satellite pieces overlap it */}
      {layer(
        planner.id,
        zOf(planner.id, 1),
        <g {...shapeProps(planner)}>
          <g mask="url(#planner-sockets)">
            <g style={{ filter: shadow(planner), transition: "filter 300ms" }}>
              <rect
                x={plannerRect.x0}
                y={plannerRect.y0}
                width={plannerRect.x1 - plannerRect.x0}
                height={plannerRect.y1 - plannerRect.y0}
                rx={RX}
                fill="url(#grad-planner)"
              />
              <g clipPath="url(#clip-planner)">{shine(contentBox(planner), "0s")}</g>
            </g>
          </g>
        </g>,
      )}

      {pieces.map((piece) =>
        layer(
          piece.id,
          zOf(piece.id, 2),
          <g {...shapeProps(piece)}>
            <g style={{ filter: shadow(piece), transition: "filter 300ms" }}>
              <path d={paths[piece.id]} fill={`url(#grad-${piece.id})`} />
              <g clipPath={`url(#clip-${piece.id})`}>
                {shine(contentBox(piece), piece.shimmerDelay)}
              </g>
            </g>
          </g>,
        ),
      )}

      {/* Connectors over every piece, redrawn with the layout. */}
      {layer(
        "connectors",
        4,
        pieces.map((piece) => {
          const isHovered = piece.id === hoveredId;
          // Hovering the planner (the hub) lights every connector.
          const isLit = isHovered || isPlannerHovered;
          const pulseCount = isLit ? PULSES_PER_CONNECTOR_HOVER : PULSES_PER_CONNECTOR;
          const pulseDuration = isLit ? PULSE_DURATION_SECONDS_HOVER : PULSE_DURATION_SECONDS;

          return (
            <g key={piece.id}>
              {/* connector trace looping from this piece through the
                  planner's interior and back into this piece, with glowing
                  pulses traveling along it. Hovering this piece lights its
                  own connector in a light tint of its color. */}
              <path
                id={`connector-${piece.id}`}
                d={connectorPath(piece.connector, layout, piece.id)}
                fill="none"
                stroke={isHovered ? piece.connectorGlow : "#FDE68A"}
                strokeOpacity={isHovered ? 0.5 : isLit ? 0.6 : hoveredId ? 0.12 : 0.3}
                strokeWidth={isLit ? 3 : 2}
                className="pointer-events-none transition-[stroke-opacity,stroke-width,stroke] duration-300"
              />
              {getPulseBeginTimes(piece.connectorBeginDelay, pulseCount, pulseDuration).map(
                (begin, i) => (
                  // Keying on isLit forces these SMIL animations to remount
                  // (instead of just re-rendering their attributes) so the
                  // new dur/begin actually take effect immediately.
                  <g key={`${isLit}-${i}`} className="pointer-events-none">
                    <animateMotion
                      dur={`${pulseDuration}s`}
                      repeatCount="indefinite"
                      begin={begin}
                      rotate="auto"
                    >
                      <mpath href={`#connector-${piece.id}`} />
                    </animateMotion>
                    {/* bright core — reads as a glowing stretch of the
                        line itself rather than a separate dot shape */}
                    <rect
                      x={-11}
                      y={-1.5}
                      width={20}
                      height={3}
                      rx={1.5}
                      fill="#FEF9C3"
                      opacity={isLit ? 0.8 : 0.3}
                    />
                  </g>
                ),
              )}
            </g>
          );
        }),
      )}

      {allFeatures.map((piece) => (
        <PieceContent
          key={piece.id}
          piece={piece}
          stat={statText(piece.statKey, stats)}
          isHovered={hoveredId === piece.id}
          box={contentBox(piece)}
          scale={layout[piece.id].u}
          mirrored={isEn}
          onFocusChange={hover(piece.id)}
        />
      ))}
    </div>
  );
}

// ---- phone / tablet cards ---------------------------------------------------

// Below desktop width the puzzle would shrink until its text is unreadable,
// and there's no hover — so each feature is a card you tap to open.
function FeatureCards({ stats }: { stats: HomeFeatureStats | undefined }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {allFeatures.map((piece) => {
        const Icon = piece.icon;
        const stat = statText(piece.statKey, stats);
        return (
          <Link
            key={piece.id}
            href={piece.href}
            className="group relative overflow-hidden rounded-3xl p-5 text-white shadow-lg transition active:scale-[0.98] sm:first:col-span-2"
            style={{
              backgroundImage: `linear-gradient(135deg, ${piece.gradientFrom}, ${piece.gradientTo})`,
              boxShadow: `0 10px 24px ${piece.gradientTo}40`,
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm">
                  <Icon className="size-5" />
                </span>
                <div>
                  <h3 className="text-lg font-bold leading-tight">{piece.title}</h3>
                  <p className="mt-0.5 text-sm text-white/85">{piece.description}</p>
                </div>
              </div>
              <ArrowLeft className="mt-1 size-5 shrink-0 opacity-80 transition-transform rtl:group-hover:-translate-x-1 ltr:group-hover:translate-x-1" />
            </div>

            <ul className="mt-4 space-y-1.5 text-sm text-white/90">
              {piece.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2">
                  <Check className="mt-0.5 size-4 shrink-0" />
                  {feature}
                </li>
              ))}
            </ul>

            {stat && <StatChip text={stat} className="mt-4" />}
          </Link>
        );
      })}
    </div>
  );
}

export default function MagicSection() {
  const { data: stats } = useHomeFeatureStats();

  return (
    <section className="w-full">
      <div className="mx-auto mt-16 max-w-7xl px-4 pt-4 pb-10 sm:px-6 lg:mt-22 lg:px-12">
        <div className="lg:hidden">
          <FeatureCards stats={stats} />
        </div>
        <div className="hidden lg:block">
          <Puzzle stats={stats} />
        </div>
      </div>

      <style>{`
        @keyframes magic-shine {
          0%, 15% { transform: translateX(0) rotate(20deg); }
          50% { transform: translateX(${CANVAS_WIDTH + 200}px) rotate(20deg); }
          100% { transform: translateX(${CANVAS_WIDTH + 200}px) rotate(20deg); }
        }
      `}</style>
    </section>
  );
}

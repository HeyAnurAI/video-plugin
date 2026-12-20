/**
 * A look for a whole video: its backgrounds, its parts' colours and their
 * shape. One is picked per video, so two videos don't come out looking alike.
 */
import { cool } from "./looks/cool";
import { dark } from "./looks/dark";
import { flat } from "./looks/flat";
import { vivid } from "./looks/vivid";
import { warm } from "./looks/warm";

export type Look = {
  /** Light things on a dark ground. */
  dark: boolean;
  /** Behind a picture, and behind a screen. */
  stage: string;
  screen: string;
  /** The ground's colour under the narrator's words, as "r g b". */
  fade: string;
  /** The parts' colours, in turn; a card's pills and bars use them too. */
  fills: string[];
  /** The same six, stronger: a card's lines and the one thing it points at. */
  lines: string[];
  /** What cards stand on, taken in turn by kind: each a ground, and whether it is dark. */
  cards: Ground[];
  /** What a case drawn by hand stands on, where the look has paper for it. */
  sketch?: Ground;
  shape: "circle" | "tile" | "ring";
  /** A part's rim, and the lines between parts. */
  edge: string;
  line: string;
};

export type Ground = { ground: string; dark: boolean };

const INK = "#1c1c1a";
const on = (ground: string, dark = false): Ground => ({ ground, dark });
const NIGHT = "radial-gradient(circle at 50% 35%, #26345a 0%, #0f1729 72%)";
const GLOW =
  "radial-gradient(circle at 28% 38%, #abd9fd 0%, transparent 45%), radial-gradient(circle at 74% 62%, #cfbefe 0%, transparent 50%), radial-gradient(circle at 50% 112%, #fee691 0%, transparent 45%), #faf9f6";
const SKY = "linear-gradient(135deg, #cfbefe 0%, #abd9fd 100%)";

/** The first five; the rest come in families, a file each under looks/. */
const FIRST: Record<string, Look> = {
  glow: {
    dark: false,
    stage: GLOW,
    screen: SKY,
    fade: "250 249 246",
    fills: ["#abd9fd", "#b5f1be", "#fee691", "#cfbefe", "#ffd6a9", "#ffcaca"],
    lines: ["#4dabf7", "#69db7c", "#fcc419", "#9775fa", "#ffa94d", "#ff8787"],
    // Its cards as they always were: one ground per kind, three of them dark.
    cards: [
      on(NIGHT, true),
      on(GLOW),
      on(SKY),
      on(NIGHT, true),
      on("linear-gradient(135deg, #cfbefe 0%, #ffd6a9 100%)"),
      on("#ffd6a9"),
      on("linear-gradient(135deg, #b5f1be 0%, #abd9fd 100%)"),
      on(SKY),
      on(SKY),
      on(NIGHT, true),
      on(GLOW),
    ],
    sketch: on("radial-gradient(#dad9d6 1.5px, transparent 1.5px) 0 0 / 32px 32px, #fdfcf8"),
    shape: "circle",
    edge: "#fff",
    line: INK,
  },
  night: {
    dark: true,
    stage: NIGHT,
    screen: "linear-gradient(135deg, #1b2440 0%, #2f2a5a 100%)",
    fade: "15 23 41",
    fills: ["#74c0fc", "#8ce99a", "#ffe066", "#b197fc", "#ffc078", "#ffa8a8"],
    lines: ["#4dabf7", "#51cf66", "#fcc419", "#9775fa", "#ffa94d", "#ff8787"],
    cards: [
      on(NIGHT, true),
      on("linear-gradient(135deg, #1b2440 0%, #2f2a5a 100%)", true),
      on("radial-gradient(circle at 30% 70%, #2a2f5e 0%, #101626 70%)", true),
    ],
    shape: "circle",
    edge: "#0f1729",
    line: "#ffffff",
  },
  sun: {
    dark: false,
    stage: "linear-gradient(135deg, #fff1d6 0%, #ffd9bf 100%)",
    screen: "linear-gradient(135deg, #ffe3c2 0%, #ffc9c9 100%)",
    fade: "255 243 228",
    fills: ["#ffec99", "#ffc9c9", "#d0bfff", "#a5d8ff", "#b2f2bb", "#ffd8a8"],
    lines: ["#fab005", "#ff8787", "#9775fa", "#4dabf7", "#51cf66", "#ff922b"],
    cards: [
      on("linear-gradient(135deg, #fff1d6 0%, #ffd9bf 100%)"),
      on("#ffd6a9"),
      on("linear-gradient(135deg, #ffe3c2 0%, #ffc9c9 100%)"),
    ],
    shape: "tile",
    edge: "#fff",
    line: INK,
  },
  mint: {
    dark: false,
    stage: "linear-gradient(135deg, #d8f5e3 0%, #cdeefd 100%)",
    screen: "linear-gradient(135deg, #c3fae8 0%, #d0ebff 100%)",
    fade: "238 249 245",
    fills: ["#20c997", "#339af0", "#fab005", "#cc5de8", "#ff922b", "#ff6b6b"],
    lines: ["#0ca678", "#1c7ed6", "#f08c00", "#ae3ec9", "#f76707", "#f03e3e"],
    cards: [
      on("linear-gradient(135deg, #b5f1be 0%, #abd9fd 100%)"),
      on("linear-gradient(135deg, #d8f5e3 0%, #cdeefd 100%)"),
      on("linear-gradient(135deg, #c3fae8 0%, #d0ebff 100%)"),
    ],
    shape: "ring",
    edge: "#fff",
    line: INK,
  },
  plain: {
    dark: false,
    stage: "#f3f0e8",
    screen: "#e8e4da",
    fade: "243 240 232",
    fills: ["#ffe8cc", "#d3f9d8", "#d0ebff", "#fff3bf", "#f3d9fa", "#ffe3e3"],
    lines: ["#f76707", "#2f9e44", "#1971c2", "#f08c00", "#9c36b5", "#e03131"],
    cards: [on("#f3f0e8"), on("#e8e4da")],
    shape: "tile",
    edge: INK,
    line: INK,
  },
};

export const LOOKS: Record<string, Look> = {
  ...FIRST,
  ...warm,
  ...cool,
  ...dark,
  ...flat,
  ...vivid,
};

export const lookOf = (name: unknown): Look =>
  (typeof name === "string" ? LOOKS[name] : undefined) ?? (LOOKS.glow as Look);

/** The kinds of card, in the order they take a look's grounds. */
const CARD_KINDS = [
  "define",
  "parts",
  "flow",
  "chain",
  "versus",
  "change",
  "number",
  "chart",
  "analogy",
  "myth",
  "case",
];
/** What a card of `kind` stands on in this look. */
export function groundOf(look: Look, kind: string, sketch = false): Ground {
  if (sketch && look.sketch) return look.sketch;
  const i = Math.max(0, CARD_KINDS.indexOf(kind));
  return look.cards[i % look.cards.length] ?? { ground: look.stage, dark: look.dark };
}

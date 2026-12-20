/**
 * A look for a whole video: its backgrounds, its parts' colours and their
 * shape. One is picked per video, so two videos don't come out looking alike.
 */
export type Look = {
  /** Light things on a dark ground. */
  dark: boolean;
  /** Behind a picture, and behind a screen. */
  stage: string;
  screen: string;
  /** The ground's colour under the narrator's words, as "r g b". */
  fade: string;
  /** The parts' colours, in turn. */
  fills: string[];
  shape: "circle" | "tile" | "ring";
  /** A part's rim, and the lines between parts. */
  edge: string;
  line: string;
};

const INK = "#1c1c1a";

export const LOOKS: Record<string, Look> = {
  glow: {
    dark: false,
    stage:
      "radial-gradient(circle at 28% 38%, #abd9fd 0%, transparent 45%), radial-gradient(circle at 74% 62%, #cfbefe 0%, transparent 50%), radial-gradient(circle at 50% 112%, #fee691 0%, transparent 45%), #faf9f6",
    screen: "linear-gradient(135deg, #cfbefe 0%, #abd9fd 100%)",
    fade: "250 249 246",
    fills: ["#abd9fd", "#b5f1be", "#fee691", "#cfbefe", "#ffd6a9", "#ffcaca"],
    shape: "circle",
    edge: "#fff",
    line: INK,
  },
  night: {
    dark: true,
    stage: "radial-gradient(circle at 50% 35%, #26345a 0%, #0f1729 72%)",
    screen: "linear-gradient(135deg, #1b2440 0%, #2f2a5a 100%)",
    fade: "15 23 41",
    fills: ["#74c0fc", "#8ce99a", "#ffe066", "#b197fc", "#ffc078", "#ffa8a8"],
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
    shape: "tile",
    edge: INK,
    line: INK,
  },
};

export const lookOf = (name: unknown): Look =>
  (typeof name === "string" ? LOOKS[name] : undefined) ?? (LOOKS.glow as Look);

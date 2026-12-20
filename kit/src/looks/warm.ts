import type { Look } from "../look";

const INK = "#1c1c1a";

/** Warm light grounds. */
export const warm: Record<string, Look> = {
  clay: {
    dark: false,
    stage: "linear-gradient(160deg, #f6dccb 0%, #e8bda3 100%)",
    screen: "linear-gradient(135deg, #efc9b3 0%, #dfa486 100%)",
    fade: "232 189 163",
    fills: ["#f2a888", "#bfd3a0", "#aecbd8", "#f0cf8e", "#e2aebf", "#f5e3c8"],
    lines: ["#c2562f", "#5f8a3c", "#3a6f8e", "#a8741a", "#a34d6d", "#b5601a"],
    cards: [
      { ground: "linear-gradient(160deg, #f6dccb 0%, #e8bda3 100%)", dark: false },
      { ground: "#f3d8c6", dark: false },
      { ground: "linear-gradient(135deg, #efcab4 0%, #f6e2cf 100%)", dark: false },
    ],
    shape: "tile",
    edge: "#fffaf6",
    line: "#5a2e1e",
  },
  peach: {
    dark: false,
    stage:
      "radial-gradient(circle at 28% 30%, #ffdcc8 0%, transparent 55%), radial-gradient(circle at 76% 72%, #ffd2c6 0%, transparent 55%), #fff7f1",
    screen: "linear-gradient(135deg, #ffe4d4 0%, #ffcdbd 100%)",
    fade: "255 247 241",
    fills: ["#ffc2a6", "#ffe08a", "#c4e6c1", "#bcd6f4", "#f6c0da", "#ffb0a4"],
    lines: ["#e8622d", "#c98a00", "#2f9e44", "#2f74c9", "#c9418a", "#e03e3e"],
    cards: [
      { ground: "#fff1e8", dark: false },
      { ground: "linear-gradient(135deg, #ffe4d4 0%, #ffd6cc 100%)", dark: false },
      { ground: "radial-gradient(circle at 30% 30%, #ffe3d2 0%, #fff7f1 70%)", dark: false },
    ],
    shape: "circle",
    edge: "#fff",
    line: INK,
  },
  amber: {
    dark: false,
    stage: "linear-gradient(180deg, #fff6dc 0%, #ffe3a6 100%)",
    screen: "linear-gradient(135deg, #ffe9b3 0%, #ffd28a 100%)",
    fade: "255 227 166",
    fills: ["#ffc933", "#ff9f5a", "#7fd3c8", "#a3b8ff", "#f6a2ba", "#b6de7c"],
    lines: ["#c77d00", "#d9480f", "#0b8277", "#3b5bdb", "#c2255c", "#4f840c"],
    cards: [
      { ground: "linear-gradient(180deg, #fff6dc 0%, #ffe3a6 100%)", dark: false },
      { ground: "#fff1cc", dark: false },
      { ground: "linear-gradient(135deg, #ffefc2 0%, #ffdca0 100%)", dark: false },
      { ground: "#fff8e6", dark: false },
    ],
    shape: "ring",
    edge: "#fff",
    line: "#4a3000",
  },
  rose: {
    dark: false,
    stage: "linear-gradient(135deg, #fdf0f2 0%, #f6d5dd 100%)",
    screen: "linear-gradient(135deg, #f9dde4 0%, #efc3cf 100%)",
    fade: "246 213 221",
    fills: ["#f4a8b9", "#ffd3a8", "#d8c3f0", "#b9e1d3", "#ffe6a3", "#accdea"],
    lines: ["#cc2f63", "#d26a00", "#6a44d8", "#0a8a63", "#a77300", "#1c6fc2"],
    cards: [
      { ground: "#fbe8ec", dark: false },
      { ground: "linear-gradient(135deg, #fdf0f2 0%, #f6d5dd 100%)", dark: false },
      { ground: "linear-gradient(135deg, #fbe1e6 0%, #f8e6dc 100%)", dark: false },
    ],
    shape: "circle",
    edge: "#fff",
    line: "#5c1f33",
  },
  sand: {
    dark: false,
    stage: "linear-gradient(180deg, #f8f1e4 0%, #ecdcc2 100%)",
    screen: "linear-gradient(135deg, #efe2cc 0%, #e2cdac 100%)",
    fade: "236 220 194",
    fills: ["#e8c38c", "#c6d49a", "#a2cabf", "#e6b195", "#cfbcde", "#f0d67c"],
    lines: ["#9c6320", "#617d24", "#2a7369", "#ad4b2c", "#684c98", "#94780a"],
    cards: [
      { ground: "#f5ecdc", dark: false },
      { ground: "linear-gradient(180deg, #f8f1e4 0%, #ecdcc2 100%)", dark: false },
    ],
    shape: "tile",
    edge: "#5b4630",
    line: "#5b4630",
  },
};

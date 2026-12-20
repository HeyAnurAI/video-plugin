import type { Look } from "../look";

const INK = "#1c1c1a";

/** Bold, saturated grounds. */
export const vivid: Record<string, Look> = {
  candy: {
    dark: false,
    stage: "linear-gradient(135deg, #ff9ccf 0%, #cf9cff 100%)",
    screen: "linear-gradient(135deg, #ff9ecf 0%, #c9a3ff 100%)",
    fade: "215 160 255",
    fills: ["#ffd1ea", "#e5ccff", "#c6f0ff", "#fff0a8", "#ffd6c2", "#c9f7dc"],
    lines: ["#e8338e", "#9b3df0", "#1c8fd6", "#d99a00", "#f0622d", "#1fa868"],
    cards: [
      { ground: "linear-gradient(135deg, #ff9ccf 0%, #cf9cff 100%)", dark: false },
      { ground: "linear-gradient(160deg, #ffc8e4 0%, #ff9ecf 100%)", dark: false },
      { ground: "linear-gradient(135deg, #d9b8ff 0%, #b98cff 100%)", dark: false },
    ],
    shape: "circle",
    edge: "#fff",
    line: "#8a1f5c",
  },
  citrus: {
    dark: false,
    stage: "linear-gradient(135deg, #fff04d 0%, #c6f24a 100%)",
    screen: "linear-gradient(135deg, #ffd23f 0%, #ff9f3a 100%)",
    fade: "198 242 74",
    fills: ["#fffbe0", "#ffe0b8", "#e6ffd0", "#ffd0c2", "#d6f5ff", "#fff3a3"],
    lines: ["#e07a00", "#e8590c", "#4c9a0b", "#e03131", "#1971c2", "#b08800"],
    cards: [
      { ground: "linear-gradient(135deg, #fff04d 0%, #c6f24a 100%)", dark: false },
      { ground: "linear-gradient(135deg, #ffd23f 0%, #ff9f3a 100%)", dark: false },
      { ground: "linear-gradient(160deg, #dcff6b 0%, #fff04d 100%)", dark: false },
    ],
    shape: "tile",
    edge: "#fff",
    line: INK,
  },
  berry: {
    dark: true,
    stage: "radial-gradient(circle at 30% 30%, #b5179e 0%, #5a0f8a 55%, #2b0a4a 100%)",
    screen: "linear-gradient(135deg, #7b1fa2 0%, #c2185b 100%)",
    fade: "43 10 74",
    fills: ["#ff9ed2", "#d6a8ff", "#ffc2a8", "#ffe08a", "#a8e4ff", "#b8f5c8"],
    lines: ["#f0368f", "#a052f5", "#f5703a", "#e0a000", "#2f9ee8", "#22b573"],
    cards: [
      {
        ground: "radial-gradient(circle at 30% 30%, #b5179e 0%, #5a0f8a 55%, #2b0a4a 100%)",
        dark: true,
      },
      { ground: "linear-gradient(135deg, #5a0f8a 0%, #8e1a6e 100%)", dark: true },
      { ground: "linear-gradient(135deg, #7b1fa2 0%, #c2185b 100%)", dark: true },
      { ground: "linear-gradient(160deg, #4a0e6b 0%, #9d1458 100%)", dark: true },
    ],
    shape: "ring",
    edge: "#2b0a4a",
    line: "#ffffff",
  },
  pop: {
    dark: false,
    stage: "#ffe14d",
    screen: "linear-gradient(135deg, #4dc3ff 0%, #ffe14d 100%)",
    fade: "255 225 77",
    fills: ["#8fd8ff", "#ff9a9a", "#fff176", "#9ff0b0", "#ffc4f0", "#ffbe7a"],
    lines: ["#0066e6", "#e0182d", "#c78a00", "#119944", "#c2189c", "#e8590c"],
    cards: [
      { ground: "#e0182d", dark: true },
      { ground: "#ffe14d", dark: false },
      { ground: "#4dc3ff", dark: false },
      { ground: "#fffdf3", dark: false },
    ],
    shape: "tile",
    edge: INK,
    line: INK,
  },
  lagoon: {
    dark: false,
    stage: "linear-gradient(135deg, #3ff0d8 0%, #3aa8ff 100%)",
    screen: "linear-gradient(135deg, #00d4c8 0%, #2b7bff 100%)",
    fade: "58 168 255",
    fills: ["#7ce8e0", "#9cd0ff", "#ffe27a", "#ffa8c0", "#c2b2ff", "#9cecaa"],
    lines: ["#0a5f8a", "#1446b8", "#c25e00", "#c8205a", "#5b34c9", "#1f7a33"],
    cards: [
      { ground: "linear-gradient(135deg, #3ff0d8 0%, #3aa8ff 100%)", dark: false },
      { ground: "linear-gradient(160deg, #7af5e6 0%, #3fd0f0 100%)", dark: false },
      { ground: "linear-gradient(135deg, #22d3ee 0%, #1f8bff 100%)", dark: false },
    ],
    shape: "ring",
    edge: "#fff",
    line: "#06324f",
  },
};

import type { Look } from "../look";

/** Dark grounds with bright parts. */
export const dark: Record<string, Look> = {
  midnight: {
    dark: true,
    stage:
      "radial-gradient(ellipse at 50% 0%, #11304a 0%, transparent 60%), linear-gradient(180deg, #0a111e 0%, #04070d 100%)",
    screen: "linear-gradient(160deg, #0f2236 0%, #060a12 100%)",
    fade: "4 7 13",
    fills: ["#99e9f2", "#a5d8ff", "#c5f6fa", "#d0bfff", "#b2f2bb", "#ffec99"],
    lines: ["#1098ad", "#1c7ed6", "#0c8599", "#7048e8", "#2f9e44", "#e67700"],
    cards: [
      {
        ground:
          "radial-gradient(ellipse at 50% 0%, #11304a 0%, transparent 60%), linear-gradient(180deg, #0a111e 0%, #04070d 100%)",
        dark: true,
      },
      { ground: "linear-gradient(160deg, #0f2236 0%, #060a12 100%)", dark: true },
      { ground: "radial-gradient(circle at 80% 20%, #0f2a40 0%, #04070d 65%)", dark: true },
    ],
    shape: "ring",
    edge: "#04070d",
    line: "#99e9f2",
  },
  forest: {
    dark: true,
    stage: "radial-gradient(circle at 50% 30%, #1d3b2c 0%, #0b1a12 75%)",
    screen: "linear-gradient(135deg, #173225 0%, #0a1710 100%)",
    fade: "11 26 18",
    fills: ["#b2f2bb", "#c0eb75", "#ffe066", "#96f2d7", "#ffc078", "#a5d8ff"],
    lines: ["#2f9e44", "#5c940d", "#e67700", "#0ca678", "#e8590c", "#1971c2"],
    cards: [
      { ground: "radial-gradient(circle at 50% 30%, #1d3b2c 0%, #0b1a12 75%)", dark: true },
      { ground: "linear-gradient(135deg, #173225 0%, #0a1710 100%)", dark: true },
      { ground: "linear-gradient(180deg, #0f2419 0%, #08130d 100%)", dark: true },
    ],
    shape: "tile",
    edge: "#0b1a12",
    line: "#d3f9d8",
  },
  plum: {
    dark: true,
    stage: "radial-gradient(circle at 50% 35%, #3b1d4a 0%, #170b1f 75%)",
    screen: "linear-gradient(135deg, #2e1640 0%, #3d1530 100%)",
    fade: "23 11 31",
    fills: ["#eebefa", "#fcc2d7", "#d0bfff", "#ffd8a8", "#a5d8ff", "#c3fae8"],
    lines: ["#ae3ec9", "#d6336c", "#7048e8", "#e8590c", "#1c7ed6", "#0ca678"],
    cards: [
      { ground: "radial-gradient(circle at 50% 35%, #3b1d4a 0%, #170b1f 75%)", dark: true },
      { ground: "linear-gradient(135deg, #2e1640 0%, #3d1530 100%)", dark: true },
      { ground: "radial-gradient(circle at 25% 75%, #3a1838 0%, #140a1c 70%)", dark: true },
    ],
    shape: "circle",
    edge: "#f3d9fa",
    line: "#f3d9fa",
  },
  charcoal: {
    dark: true,
    stage: "radial-gradient(circle at 50% 40%, #2a2a2c 0%, #161617 75%)",
    screen: "linear-gradient(135deg, #2a2a2d 0%, #18181a 100%)",
    fade: "22 22 23",
    fills: ["#ffe066", "#a5d8ff", "#b2f2bb", "#ffc9c9", "#d0bfff", "#ffd8a8"],
    lines: ["#e67700", "#1971c2", "#2b8a3e", "#e03131", "#6741d9", "#d9480f"],
    cards: [
      { ground: "radial-gradient(circle at 50% 40%, #2a2a2c 0%, #161617 75%)", dark: true },
      { ground: "#1a1a1c", dark: true },
      { ground: "linear-gradient(135deg, #2a2a2d 0%, #18181a 100%)", dark: true },
      { ground: "#222225", dark: true },
    ],
    shape: "tile",
    edge: "#e9ecef",
    line: "#e9ecef",
  },
  ember: {
    dark: true,
    stage: "radial-gradient(circle at 50% 110%, #4a1a10 0%, #1c0c08 60%, #120806 100%)",
    screen: "linear-gradient(135deg, #2a120c 0%, #3d1a10 100%)",
    fade: "28 12 8",
    fills: ["#ffd8a8", "#ffe066", "#ffc9c9", "#fcc2d7", "#ffec99", "#c3fae8"],
    lines: ["#e8590c", "#e67700", "#e03131", "#c2255c", "#f08c00", "#0c8599"],
    cards: [
      {
        ground: "radial-gradient(circle at 50% 110%, #4a1a10 0%, #1c0c08 60%, #120806 100%)",
        dark: true,
      },
      { ground: "linear-gradient(135deg, #2a120c 0%, #3d1a10 100%)", dark: true },
      { ground: "linear-gradient(180deg, #1f0d08 0%, #120806 100%)", dark: true },
    ],
    shape: "circle",
    edge: "#ff922b",
    line: "#ffd8a8",
  },
};

import type { Look } from "../look";

const INK = "#1c1c1a";

/** Cool light grounds. */
export const cool: Record<string, Look> = {
  ocean: {
    dark: false,
    stage: "linear-gradient(180deg, #e8f4fd 0%, #b3d8f4 100%)",
    screen: "linear-gradient(160deg, #cde6fa 0%, #9fcbef 100%)",
    fade: "179 216 244",
    fills: ["#74c0fc", "#99e9f2", "#ffd43b", "#c5d0ff", "#b2f2bb", "#ffc9c9"],
    lines: ["#1c7ed6", "#0c8599", "#e8a200", "#4c6ef5", "#2f9e44", "#e03131"],
    cards: [
      { ground: "linear-gradient(180deg, #e8f4fd 0%, #b3d8f4 100%)", dark: false },
      { ground: "linear-gradient(160deg, #cde6fa 0%, #9fcbef 100%)", dark: false },
      { ground: "#e3f0fa", dark: false },
    ],
    shape: "tile",
    edge: "#fff",
    line: "#0b3d66",
  },
  ice: {
    dark: false,
    stage: "radial-gradient(circle at 50% 30%, #fbfdfe 0%, #e8f1f6 75%)",
    screen: "linear-gradient(180deg, #eef5f9 0%, #dce9f1 100%)",
    fade: "232 241 246",
    fills: ["#8fdcf2", "#b4cdf2", "#9eead9", "#cfc3fa", "#ffe08a", "#ffc2ce"],
    lines: ["#1098ad", "#3b6fd4", "#0ca678", "#7048e8", "#d9a000", "#d6336c"],
    cards: [
      { ground: "radial-gradient(circle at 50% 30%, #fbfdfe 0%, #e8f1f6 75%)", dark: false },
      { ground: "linear-gradient(180deg, #f3f8fb 0%, #dbe8f0 100%)", dark: false },
    ],
    shape: "ring",
    edge: "#fff",
    line: "#2b4a5e",
  },
  lilac: {
    dark: false,
    stage: "radial-gradient(circle at 30% 20%, #f6f1ff 0%, #e6dcfa 80%)",
    screen: "linear-gradient(135deg, #ece4fc 0%, #dcd2f7 100%)",
    fade: "230 220 250",
    fills: ["#d0bfff", "#bac8ff", "#fcc2d7", "#a5d8ff", "#fff3bf", "#c3fae8"],
    lines: ["#7048e8", "#4263eb", "#c2255c", "#1c7ed6", "#e67700", "#0b9a7a"],
    cards: [
      { ground: "radial-gradient(circle at 30% 20%, #f6f1ff 0%, #e6dcfa 80%)", dark: false },
      { ground: "linear-gradient(135deg, #ece4fc 0%, #dcd2f7 100%)", dark: false },
      { ground: "#f1ebfd", dark: false },
    ],
    shape: "circle",
    edge: "#fff",
    line: "#3b2a6b",
  },
  slate: {
    dark: false,
    stage: "#e3e8ee",
    screen: "#d5dce5",
    fade: "227 232 238",
    fills: ["#b3c9e3", "#b9e0cd", "#f2d595", "#cbc2e8", "#f0bcae", "#a9d8e6"],
    lines: ["#3d5a80", "#2b8a5e", "#b07d10", "#5f4b9e", "#c0503a", "#1b7f95"],
    cards: [
      { ground: "#e3e8ee", dark: false },
      { ground: "#d5dce5", dark: false },
      { ground: "#eceff3", dark: false },
    ],
    shape: "tile",
    edge: "#334155",
    line: "#334155",
  },
  teal: {
    dark: false,
    stage: "linear-gradient(200deg, #e4f7f4 0%, #c6ece7 100%)",
    screen: "linear-gradient(135deg, #d0f0eb 0%, #b4e3dd 100%)",
    fade: "198 236 231",
    fills: ["#96f2d7", "#ffd8a8", "#a5d8ff", "#ffec99", "#eebefa", "#ffc9c9"],
    lines: ["#087f73", "#e8590c", "#1971c2", "#d9a000", "#9c36b5", "#e03131"],
    cards: [
      { ground: "linear-gradient(200deg, #e4f7f4 0%, #c6ece7 100%)", dark: false },
      { ground: "#d9f3ef", dark: false },
      { ground: "linear-gradient(135deg, #d0f0eb 0%, #b4e3dd 100%)", dark: false },
    ],
    shape: "circle",
    edge: "#fff",
    line: INK,
  },
};

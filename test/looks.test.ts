import { describe, expect, it } from "vitest";
import { groundOf, lookOf, LOOKS } from "../kit/src/look.ts";
import { LOOKS as PICKED } from "../src/script.ts";

describe("the looks a video can have", () => {
  it("are thirty, each whole: six colours and six stronger, grounds for its cards, a real shape", () => {
    expect(Object.keys(LOOKS)).toHaveLength(30);
    for (const [name, look] of Object.entries(LOOKS)) {
      expect(look.fills, name).toHaveLength(6);
      expect(look.lines, name).toHaveLength(6);
      expect(look.cards.length, name).toBeGreaterThanOrEqual(2);
      expect(look.fade, name).toMatch(/^\d{1,3} \d{1,3} \d{1,3}$/);
      expect(["circle", "tile", "ring"], name).toContain(look.shape);
      // Nothing fetched: colours and gradients only. Paper to sketch on is the first look's alone.
      expect(JSON.stringify(look), name).not.toMatch(/url\(|https?:/);
      if (name !== "glow") expect(look.sketch, name).toBeUndefined();
    }
  });

  it("are the ones the plugin picks from, and an unknown one falls back to the first", () => {
    expect([...PICKED].sort()).toEqual(Object.keys(LOOKS).sort());
    expect(lookOf("gone")).toBe(LOOKS.glow);
    expect(lookOf(undefined)).toBe(LOOKS.glow);
  });

  it("give every kind of card a ground, the first look's as they always were", () => {
    const glow = lookOf("glow");
    // Three of its cards were dark, and a case drawn by hand stood on paper.
    for (const kind of ["define", "chain", "myth"]) expect(groundOf(glow, kind).dark).toBe(true);
    for (const kind of ["parts", "flow", "versus", "change", "number", "chart", "analogy", "case"])
      expect(groundOf(glow, kind).dark).toBe(false);
    expect(groundOf(glow, "case", true)).toBe(glow.sketch);
    // A dark look's cards are all dark; a kind it doesn't know still gets a ground.
    const midnight = lookOf("midnight");
    for (const kind of ["define", "parts", "change", "chart", "case", "something new"])
      expect(groundOf(midnight, kind).dark).toBe(true);
  });
});

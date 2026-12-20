import { describe, expect, it } from "vitest";
import { readAnswer, scriptPrompt } from "../src/propose.ts";
import {
  catalogue,
  checkPicture,
  checkScene,
  checkScreen,
  KINDS,
  registerKinds,
} from "../src/scenes.ts";
import { checkScript, clearSceneKinds, LOOKS, mostlyCards, pickLook } from "../src/script.ts";

const kind = (name: string) => {
  const k = KINDS.find((x) => x.kind === name);
  if (!k) throw new Error(`no kind ${name}`);
  return k;
};

describe("the video's scene kinds", () => {
  it("takes a scene that fits its kind", () => {
    expect(
      checkScene(kind("flow"), {
        kind: "flow",
        steps: ["Trial", "Add card", "Invite team"],
        key: 2,
        note: "price changes here",
      }),
    ).toBeNull();
    // A note is optional; a drawn case is a flag.
    expect(checkScene(kind("flow"), { kind: "flow", steps: ["A", "B", "C"], key: 0 })).toBeNull();
    expect(
      checkScene(kind("case"), {
        kind: "case",
        name: "Maya's team",
        items: [{ name: "Maya", on: true }, { name: "Sam" }, { name: "Ana" }],
        on: "edits",
        off: "views",
        result: "1 seat",
        drawn: true,
      }),
    ).toBeNull();
  });

  it("says what's wrong in words the agent can act on", () => {
    // Too long to fit on screen.
    expect(
      checkScene(kind("myth"), { kind: "myth", belief: "x".repeat(33), truth: "Only editors do" }),
    ).toBe('"belief" is 33 characters; it fits 32.');
    // A step that isn't there.
    expect(checkScene(kind("flow"), { kind: "flow", steps: ["A", "B", "C"], key: 3 })).toMatch(
      /"key" must be the position of one of "steps"/,
    );
    // Too few, a missing group, and the wrong kind of value.
    expect(checkScene(kind("parts"), { kind: "parts", whole: "Billing", parts: ["One"] })).toBe(
      '"parts" must list 2 to 4.',
    );
    expect(checkScene(kind("versus"), { kind: "versus", verdict: "grows" })).toBe(
      '"a" is missing.',
    );
    expect(
      checkScene(kind("chain"), { kind: "chain", links: [{ name: "Team" }, { name: "Seats" }] }),
    ).toBe('"links[0].change" must be text.');
  });

  it("tells the agent every kind, only in the question a video asks", () => {
    const list = catalogue();
    for (const k of KINDS) expect(list).toContain(`${k.kind}: `);
    // The two that stay come first, then the ten cards.
    expect(list.split("\n")).toHaveLength(13);
    expect(list.startsWith("picture: ")).toBe(true);
    const prompt = scriptPrompt({ page: "Billing.md", text: "Seats cost $8.", seconds: 15 });
    expect(prompt).toContain("15-second video");
    expect(prompt).toContain("At most 38 spoken words");
    expect(prompt).toContain(list);
    expect(prompt).not.toContain("was refused");
    const again = scriptPrompt({
      page: "Billing.md",
      text: "Seats cost $8.",
      seconds: 15,
      problems: ['Beat "b1" has no scene.'],
    });
    expect(again).toContain('Your last script was refused. Fix these:\n- Beat "b1" has no scene.');
  });

  it("reads the JSON out of an agent's answer, or nothing", () => {
    expect(readAnswer('Here you go:\n```json\n{"version":1}\n```\n')).toEqual({ version: 1 });
    expect(readAnswer("I can't do that.")).toBeNull();
    expect(readAnswer('{"version":')).toBeNull();
    expect(readAnswer(null)).toBeNull();
  });
});

describe("the person's own instructions", () => {
  it("go to the agent with the question, cut to what is sent, and only when written", () => {
    const base = { page: "Billing.md", text: "Seats cost $8.", seconds: 15 };
    expect(scriptPrompt(base)).not.toContain("The person asks this of every video");
    expect(scriptPrompt({ ...base, style: "   " })).not.toContain("The person asks this");
    const prompt = scriptPrompt({ ...base, style: "Start with the mistake. No jargon." });
    expect(prompt).toContain(
      "The person asks this of every video; follow it where the rules above allow:\nStart with the mistake. No jargon.\n",
    );
    // Before the document, so a long doc never pushes it out.
    expect(prompt.indexOf("Start with the mistake")).toBeLessThan(prompt.indexOf("Document ("));
    expect(scriptPrompt({ ...base, style: "x".repeat(900) })).toContain(`${"x".repeat(600)}\n`);
    expect(scriptPrompt({ ...base, style: "x".repeat(900) })).not.toContain("x".repeat(601));
  });
});

describe("what a video costs", () => {
  it("grows with the doc and with the length, to the nearest 500 tokens", async () => {
    const { estimateTokens, MAX_DOC_CHARS } = await import("../src/propose.ts");
    const short = estimateTokens(1_000, 15);
    expect(short % 500).toBe(0);
    expect(estimateTokens(40_000, 15)).toBeGreaterThan(short + 9_000);
    expect(estimateTokens(40_000, 180)).toBeGreaterThan(estimateTokens(40_000, 15) + 4_000);
    // Past what is sent, a longer doc costs no more.
    expect(estimateTokens(MAX_DOC_CHARS * 3, 60)).toBe(estimateTokens(MAX_DOC_CHARS, 60));
  });
});

describe("the scenes that stay", () => {
  const about = { parts: new Set(["you", "model", "air"]), chunks: 3 };

  it("takes a picture whose steps act on parts that have a place", () => {
    expect(
      checkPicture(
        {
          kind: "picture",
          steps: [
            { show: ["you", "model"] },
            { send: [{ from: "model", to: "air", what: "book the seat", lost: true }] },
            { mark: [{ on: "air", as: "ask", text: "booked, or not?" }], look: "all" },
          ],
        },
        about,
      ),
    ).toBeNull();
  });

  it("refuses a picture that names no such part, says too much, or does nothing", () => {
    const one = (step: object) => checkPicture({ kind: "picture", steps: [step] }, about);
    expect(one({ show: ["cache"] })).toMatch(/must name parts that have a col and a row/);
    expect(one({ send: [{ from: "you", to: "you", what: "hi" }] })).toMatch(/and differ/);
    // A fifth over its limit still reads well, so it stays as written; past that it is refused.
    expect(one({ send: [{ from: "you", to: "air", what: "x".repeat(32) }] })).toBeNull();
    expect(one({ send: [{ from: "you", to: "air", what: "x".repeat(33) }] })).toMatch(
      /at most 26 characters/,
    );
    expect(one({ mark: [{ on: "air", as: "broken" }] })).toMatch(/ok, bad or ask/);
    expect(one({})).toBe("Nothing happens in it: show, send, mark or note something.");
    // More steps than the beat has chunks.
    expect(checkPicture({ kind: "picture", steps: [{}, {}, {}, {}] }, about)).toMatch(
      /one step per chunk, 3 here/,
    );
  });

  it("takes a phone chat, and refuses what a phone can't show", () => {
    const screen = (steps: unknown) => checkScreen({ kind: "screen", steps }, about);
    expect(
      screen([
        [{ you: "Book option 2" }],
        [{ card: { title: "Option 2", rows: ["Live price"] } }, { button: "Book" }],
        [{ tap: 2 }],
      ]),
    ).toBeNull();
    expect(screen([[{ video: "x" }]])).toMatch(
      /one of you, agent, card, button, tap, tag, head, line, field/,
    );
    expect(screen([[{ button: "x".repeat(23) }]])).toMatch(/at most 18 characters/);
    expect(screen([[], []])).toBe("Nothing happens in it: put something on the screen.");
  });

  it("mends what an agent writes a little off, losing nothing", () => {
    // "all" in a list, one thing where a list goes, a bare pair, a bare part to look at.
    const scene = {
      kind: "picture",
      steps: [
        { show: "you", look: ["all"] },
        { send: { from: "you", to: "model", what: "hello" }, link: ["model", "air"], look: "air" },
        { mark: { on: "air", as: "ok" }, look: [] },
      ],
    };
    expect(checkPicture(scene, about)).toBeNull();
    expect(scene.steps).toEqual([
      { show: ["you"], look: "all" },
      {
        send: [{ from: "you", to: "model", what: "hello" }],
        link: [["model", "air"]],
        look: ["air"],
      },
      { mark: [{ on: "air", as: "ok" }] },
    ]);
  });

  it("cuts only what is near its limit at first, and gives a beat's last chunk the steps past it", () => {
    const sent = (n: number) => ({
      kind: "picture",
      steps: [{ send: [{ from: "you", to: "air", what: "x".repeat(n) }] }],
    });
    // Up to half over is cut to fit; further over is sent back, until everything is cut.
    const near = sent(39);
    expect(checkPicture(near, { ...about, clip: "near" })).toBeNull();
    expect(near.steps[0]?.send[0]?.what).toHaveLength(26);
    expect(checkPicture(sent(40), { ...about, clip: "near" })).toMatch(/at most 26 characters/);
    expect(checkPicture(sent(40), { ...about, clip: "all" })).toBeNull();
    const many = {
      kind: "picture",
      steps: [{ show: ["you"] }, {}, { show: ["model"] }, { show: ["air"], look: "all" }],
    };
    expect(checkPicture(many, about)).toMatch(/one step per chunk, 3 here/);
    expect(checkPicture(many, { ...about, clip: "near" })).toBeNull();
    expect(many.steps).toEqual([{ show: ["you"] }, {}, { show: ["model", "air"], look: "all" }]);
    const chat = {
      kind: "screen",
      steps: [[{ you: "Hi" }], [], [{ agent: "Hello" }], [{ tap: 1 }]],
    };
    expect(checkScreen(chat, { ...about, clip: "near" })).toBeNull();
    expect(chat.steps).toEqual([[{ you: "Hi" }], [], [{ agent: "Hello" }, { tap: 1 }]]);
  });

  it("cuts text that is too long to fit when told to, instead of refusing it", () => {
    const long = "Nonstop, leaves 7:05 in the morning, lands 3:30";
    const scene = () => ({
      kind: "screen",
      steps: [[{ card: { title: "Option 2", rows: [long, "a", "b", "c"] } }]],
    });
    // As asked the first time: refused, with where.
    expect(checkScreen(scene(), about)).toBe('"steps[0].card.rows" lists at most 3 lines.');
    const three = { kind: "screen", steps: [[{ card: { title: "Option 2", rows: [long] } }]] };
    expect(checkScreen(three, about)).toBe(
      '"steps[0][0].card.rows[0]" is text of at most 28 characters.'.replace("[0][0]", "[0]"),
    );
    // The second time: taken, cut at a word.
    const cut = scene();
    expect(checkScreen(cut, { ...about, clip: "all" })).toBeNull();
    expect(cut.steps[0]?.[0]?.card.rows).toEqual(["Nonstop, leaves 7:05 in the…", "a", "b"]);
    const sent = {
      kind: "picture",
      steps: [{ send: [{ from: "you", to: "air", what: "x".repeat(40) }] }],
    };
    expect(checkPicture(sent, { ...about, clip: "all" })).toBeNull();
    expect(sent.steps[0]?.send[0]?.what).toHaveLength(26);
    // A card kind's text too.
    const myth = {
      kind: "myth",
      belief: "The model is the clever part that books",
      truth: "Code books",
    };
    expect(checkScene(kind("myth"), myth, "all")).toBeNull();
    expect(myth.belief).toBe("The model is the clever part…");
  });

  it("lays the parts out as a map, a line, a stack or a ring, and holds each to its size", () => {
    clearSceneKinds();
    registerKinds();
    const script = (layout: unknown, n: number, extra: object = {}): unknown => ({
      version: 1,
      title: "Launch",
      understanding: {
        idea: "i",
        layout,
        parts: Array.from({ length: n }, (_, i) => ({
          id: `p${String(i)}`,
          name: "Step",
          ...extra,
        })),
        relations: [],
        mistaken: "m",
      },
      beats: [{ id: "b1", chunks: ["One two three."] }],
      scenes: { b1: { kind: "picture", steps: [{ show: ["p0", "p1"] }] } },
    });
    const doc = { text: "", seconds: 60 };
    // Off a map a part needs no cell: its place is its turn in the list.
    for (const layout of ["line", "stack", "ring", "Line"])
      expect(checkScript(script(layout, 3), doc)).toMatchObject({ ok: true });
    // On a map it does, and a picture of parts with none is refused.
    expect(checkScript(script("map", 3), doc)).toMatchObject({ ok: false });
    const odd = checkScript(script("spiral", 3), doc);
    expect(odd.ok ? [] : odd.problems).toContain(
      '"understanding.layout" is map, line, stack or ring.',
    );
    expect(checkScript(script("stack", 6), doc)).toMatchObject({
      ok: false,
      problems: ["A stack holds 5 parts at most; this has 6."],
    });
    // A date on a line is short; too long, it is sent back, or cut when clipping.
    const long = script("line", 2, { when: "the first quarter of 2026" });
    expect(checkScript(long, doc)).toMatchObject({ ok: false });
    expect(checkScript(long, { ...doc, clip: "all" })).toMatchObject({ ok: true });
  });

  it("takes a chart of numbers and a window's page, and picks a look other than the last", () => {
    const mon = { label: "Mon", value: 120 };
    const chart = {
      kind: "chart",
      title: "Orders by day",
      bars: [mon, { label: "Thu", value: 210, show: "210" }],
      key: 1,
    };
    expect(checkScene(kind("chart"), chart)).toBeNull();
    expect(checkScene(kind("chart"), { ...chart, bars: [mon] })).toMatch(/must list 2 to 6/);
    expect(
      checkScene(kind("chart"), { ...chart, bars: [mon, { label: "Tue", value: "many" }] }),
    ).toBe('"bars[1].value" must be a number, zero or more.');
    const page = (steps: unknown, on: unknown = "window") =>
      checkScreen({ kind: "screen", on, steps }, about);
    expect(
      page([
        [{ head: "Your order" }],
        [{ line: "Two mugs" }, { field: ["Total", "$38.00"] }],
        [{ button: "Pay" }],
      ]),
    ).toBeNull();
    expect(page([[{ field: ["Total"] }]])).toMatch(/a name of at most 16 characters and its value/);
    expect(page([[{ head: "x" }]], "watch")).toBe('"on" is phone or window.');
    for (const last of [...LOOKS, null, "gone"])
      for (const r of [0, 0.5, 0.999]) {
        const next = pickLook(last, () => r);
        expect(LOOKS).toContain(next);
        expect(next).not.toBe(last);
      }
  });

  it("places parts on the grid, one to a cell, and counts a deck of cards", () => {
    clearSceneKinds();
    registerKinds();
    const script = (parts: object[], kinds: string[]): unknown => ({
      version: 1,
      title: "Booking",
      understanding: { idea: "i", parts, relations: [], mistaken: "m" },
      beats: kinds.map((_, i) => ({
        id: `b${String(i)}`,
        say: "One two three.",
        chunks: ["One two three."],
      })),
      scenes: Object.fromEntries(
        kinds.map((k, i) => [
          `b${String(i)}`,
          k === "picture"
            ? { kind: k, steps: [{ show: ["a", "b"] }] }
            : { kind: "myth", belief: "The model books", truth: "Code books" },
        ]),
      ),
    });
    const doc = { text: "", seconds: 60 };
    const you = { id: "a", name: "You", icon: "user", col: 0, row: 1 };
    const model = { id: "b", name: "Model", icon: "sparkles", col: 1, row: 1 };
    const placed = [you, model];
    const good = checkScript(script(placed, ["picture", "myth"]), doc);
    expect(good.ok).toBe(true);
    if (good.ok) expect(mostlyCards(good.script)).toBeNull();
    const cards = checkScript(script(placed, ["picture", "myth", "myth"]), doc);
    expect(cards.ok && mostlyCards(cards.script)).toMatch(/Only 1 of 3 beats/);
    // Two parts in one cell, a part off the grid, and a picture of parts with no place.
    const same = [you, { ...model, col: 0 }];
    expect(checkScript(script(same, ["picture"]), doc)).toMatchObject({
      ok: false,
      problems: expect.arrayContaining([
        'Part "b" sits where another part is: one part to a cell.',
      ]) as unknown,
    });
    const off = checkScript(script([you, { ...model, col: 5 }], ["myth"]), doc);
    expect(off).toMatchObject({ ok: false });
    const bare = checkScript(
      script(
        [
          { id: "a", name: "You" },
          { id: "b", name: "Model" },
        ],
        ["picture"],
      ),
      doc,
    );
    expect(bare).toMatchObject({ ok: false });
  });
});

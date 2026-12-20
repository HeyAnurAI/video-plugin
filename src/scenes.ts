/**
 * The kinds of scene. Two stay across beats and draw the subject itself: the
 * picture (the doc's parts, and what passes between them) and the screen (an
 * example played as a phone chat). Ten are cards, one per kind of meaning
 * (Mock - Video Scene Kinds), for what a picture can't show. Each says what it
 * needs and how long each text may be; a scene changes once on each spoken chunk.
 */
import { registerSceneKind, type About, type Clip, type Scene } from "./script.ts";

/** A field of a scene: text of at most `max` characters, a whole number, a yes/no, a list or a group. */
type Field =
  | { t: "text"; max: number; optional?: true }
  | { t: "index"; of: string }
  | { t: "number" }
  | { t: "flag"; optional: true }
  | { t: "list"; min: number; max: number; item: Field }
  | { t: "group"; fields: Record<string, Field> };

const text = (max: number): Field => ({ t: "text", max });
const maybe = (max: number): Field => ({ t: "text", max, optional: true });
const list = (min: number, max: number, item: Field): Field => ({ t: "list", min, max, item });
const group = (fields: Record<string, Field>): Field => ({ t: "group", fields });
const row = group({ label: text(18), value: maybe(10) });

export type Kind = { kind: string; use: string; fields: Record<string, Field> };

export const KINDS: Kind[] = [
  {
    kind: "define",
    use: "what a thing is: the term, then what it is, while what it isn't falls away",
    fields: { term: text(24), is: text(28), isnt: list(2, 2, text(24)) },
  },
  {
    kind: "parts",
    use: "a whole has parts: the whole, then its parts branching out",
    fields: { whole: text(24), parts: list(2, 4, text(22)) },
  },
  {
    kind: "flow",
    use: "things happen in order: the steps light in turn, then the one that matters holds",
    fields: { steps: list(3, 5, text(16)), key: { t: "index", of: "steps" }, note: maybe(24) },
  },
  {
    kind: "chain",
    use: "one thing causes another: each link pushes the next",
    fields: { links: list(2, 3, group({ name: text(18), change: text(16) })) },
  },
  {
    kind: "versus",
    use: "this instead of that: two cases side by side on the same two rows, then the difference",
    fields: {
      a: group({ name: text(20), rows: list(2, 2, group({ label: text(14), value: text(10) })) }),
      b: group({ name: text(20), rows: list(2, 2, group({ label: text(14), value: text(10) })) }),
      verdict: text(26),
    },
  },
  {
    kind: "change",
    use: "something changed: how it was, how it is now, and what that gives",
    fields: { thing: text(20), before: list(1, 2, row), after: list(2, 4, row), gain: row },
  },
  {
    kind: "number",
    use: "how much: one number, then something familiar it equals, then who it is for",
    fields: { value: text(8), unit: text(22), like: text(20), note: maybe(18) },
  },
  {
    kind: "chart",
    use: "a few numbers compared: the bars grow in turn, then the one that matters stands out",
    fields: {
      title: text(28),
      bars: list(2, 6, group({ label: text(10), value: { t: "number" }, show: maybe(8) })),
      key: { t: "index", of: "bars" },
    },
  },
  {
    kind: "analogy",
    use: "it works like something known: the known thing's three parts, then the new thing's, lined up",
    fields: {
      known: group({ name: text(18), parts: list(3, 3, text(16)) }),
      fresh: group({ name: text(18), parts: list(3, 3, text(16)) }),
      key: { t: "index", of: "fresh.parts" },
    },
  },
  {
    kind: "myth",
    use: "what people get wrong: the wrong belief, struck, then what is true",
    fields: { belief: text(32), truth: text(32) },
  },
  {
    kind: "case",
    use: "one real case: a named group, which of them count, and what that comes to",
    fields: {
      name: text(22),
      items: list(3, 6, group({ name: text(10), on: { t: "flag", optional: true } })),
      on: text(10),
      off: text(10),
      result: text(30),
      drawn: { t: "flag", optional: true },
    },
  },
];

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Text cut to `max` characters at a word, ending in an ellipsis. */
export function clipped(v: string, max: number): string {
  if (v.length <= max) return v;
  const cut = v.slice(0, max - 1);
  // Back to the last whole word, unless the cut already falls between two.
  const word = v[max - 1] === " " ? -1 : cut.lastIndexOf(" ");
  return `${(word > max * 0.6 ? cut.slice(0, word) : cut).trimEnd()}…`;
}

/** Whether text of `length`, too long for `max`, is cut to fit rather than sent back. */
const cuts = (clip: Clip | undefined, length: number, max: number) =>
  clip === "all" || (clip === "near" && length <= Math.ceil(max * 1.5));

/**
 * What's wrong with `v` as field `f`, named `at`; null when it fits. With
 * `clip` and `put`, text that is too long is cut to fit and put back instead.
 */
function wrong(
  f: Field,
  v: unknown,
  at: string,
  whole: Record<string, unknown>,
  clip?: Clip,
  put?: (cut: string) => void,
): string | null {
  if (f.t === "text") {
    if (v === undefined && f.optional) return null;
    if (typeof v !== "string" || !v.trim()) return `"${at}" must be text.`;
    if (v.length <= f.max) return null;
    if (!put || !cuts(clip, v.length, f.max))
      return `"${at}" is ${String(v.length)} characters; it fits ${String(f.max)}.`;
    put(clipped(v, f.max));
    return null;
  }
  if (f.t === "flag")
    return v === undefined || typeof v === "boolean" ? null : `"${at}" must be true or false.`;
  if (f.t === "number")
    return typeof v === "number" && Number.isFinite(v) && v >= 0
      ? null
      : `"${at}" must be a number, zero or more.`;
  if (f.t === "index") {
    const of = f.of.split(".").reduce<unknown>((o, k) => (isObject(o) ? o[k] : undefined), whole);
    const n = Array.isArray(of) ? of.length : 0;
    return Number.isInteger(v) && (v as number) >= 0 && (v as number) < n
      ? null
      : `"${at}" must be the position of one of "${f.of}", counting from 0.`;
  }
  if (f.t === "list") {
    if (!Array.isArray(v) || v.length < f.min || v.length > f.max)
      return f.min === f.max
        ? `"${at}" must list exactly ${String(f.min)}.`
        : `"${at}" must list ${String(f.min)} to ${String(f.max)}.`;
    const list = v as unknown[];
    for (const [i, x] of list.entries()) {
      const w = wrong(f.item, x, `${at}[${String(i)}]`, whole, clip, (cut) => (list[i] = cut));
      if (w) return w;
    }
    return null;
  }
  if (!isObject(v)) return `"${at}" is missing.`;
  for (const [k, sub] of Object.entries(f.fields)) {
    const w = wrong(sub, v[k], `${at}.${k}`, whole, clip, (cut) => (v[k] = cut));
    if (w) return w;
  }
  return null;
}

/** What's wrong with a scene of a kind, as one sentence; null when it can be drawn. */
export function checkScene(kind: Kind, scene: Scene, clip?: Clip): string | null {
  for (const [k, f] of Object.entries(kind.fields)) {
    const w = wrong(f, scene[k], k, scene, clip, (cut) => (scene[k] = cut));
    if (w) return w;
  }
  return null;
}

/** A field as the agent reads it: its limit in characters, or its shape. */
function shown(f: Field): unknown {
  if (f.t === "text") return `${f.optional ? "optional, " : ""}≤${String(f.max)}`;
  if (f.t === "flag") return "optional true";
  if (f.t === "number") return "a number";
  if (f.t === "index") return `position in ${f.of}, from 0`;
  if (f.t === "list") {
    const n = f.min === f.max ? String(f.min) : `${String(f.min)}-${String(f.max)}`;
    return [shown(f.item), `(${n} of these)`];
  }
  return Object.fromEntries(Object.entries(f.fields).map(([k, x]) => [k, shown(x)]));
}

/** The most characters of a message sent, a mark's words, and a note, in the picture. */
const SENT = 26;
const MARKED = 30;
const NOTED = 36;

/**
 * Whether `o[k]` is text that fits `max`. A fifth over still reads well in a
 * picture or a chat, so it stays as written; past that it is cut to fit when
 * clipping says so.
 */
function fits(o: object, k: string | number, max: number, clip?: Clip): boolean {
  const on = o as Record<string | number, unknown>;
  const v = on[k];
  if (typeof v !== "string" || !v.trim()) return false;
  if (v.length <= Math.ceil(max * 1.2)) return true;
  if (!cuts(clip, v.length, max)) return false;
  on[k] = clipped(v, max);
  return true;
}

/** `v` as the list it should be: one thing where a list goes is a list of it. */
const listed = (v: unknown): unknown => (v === undefined || Array.isArray(v) ? v : [v]);
/** A pair given bare, where a list of pairs goes, is a list of that pair. */
const pairs = (v: unknown): unknown =>
  Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === "string") ? [v] : v;

/**
 * Mends what an agent often writes a little off and nothing is lost by
 * fixing: one thing where a list goes, "all" inside a list, and, when
 * clipping, more steps than the beat has chunks (the last takes the rest).
 */
function mendPicture(steps: unknown[], about: About): void {
  for (const step of steps) {
    if (!isObject(step)) continue;
    for (const k of ["show", "send", "mark", "note"])
      if (step[k] !== undefined) step[k] = listed(step[k]);
    for (const k of ["link", "cut"]) if (step[k] !== undefined) step[k] = pairs(step[k]);
    const look = step.look;
    if (Array.isArray(look) && (look.includes("all") || look.length === 0)) {
      if (look.length === 0) delete step.look;
      else step.look = "all";
    } else if (typeof look === "string" && look !== "all") step.look = [look];
    if (about.clip && Array.isArray(step.send) && step.send.length > 3) step.send.length = 3;
  }
  if (!about.clip || steps.length <= about.chunks) return;
  const last = steps[about.chunks - 1];
  for (const extra of steps.splice(about.chunks)) {
    if (!isObject(last) || !isObject(extra)) continue;
    for (const [k, v] of Object.entries(extra))
      last[k] = Array.isArray(v) && Array.isArray(last[k]) ? [...last[k], ...(v as unknown[])] : v;
  }
}

/** What's wrong with a picture scene; null when it can be drawn. */
export function checkPicture(scene: Scene, about: About): string | null {
  const steps = scene.steps;
  if (Array.isArray(steps)) mendPicture(steps, about);
  if (!Array.isArray(steps) || steps.length === 0 || steps.length > about.chunks)
    return `"steps" must list one step per chunk, ${String(about.chunks)} here, each {} when nothing happens.`;
  const part = (v: unknown) => typeof v === "string" && about.parts.has(v);
  const NO_PART = "must name parts that have a col and a row, by id";
  let happens = false;
  for (const [i, step] of steps.entries()) {
    const at = `steps[${String(i)}]`;
    if (!isObject(step)) return `"${at}" must be an object, {} when nothing happens.`;
    const lists = ["show", "link", "cut", "send", "mark", "note"].map((k) => step[k] ?? []);
    if (!lists.every(Array.isArray))
      return `"${at}": show, link, cut, send, mark and note are lists.`;
    const [show, link, cut, send, mark, note] = lists as unknown[][];
    if (!show?.every(part)) return `"${at}.show" ${NO_PART}.`;
    for (const pair of [...(link ?? []), ...(cut ?? [])])
      if (!Array.isArray(pair) || pair.length !== 2 || !pair.every(part))
        return `"${at}": each link or cut is a pair of part ids.`;
    if ((send?.length ?? 0) > 3) return `"${at}.send" fits 3 messages at most.`;
    for (const m of send ?? []) {
      if (!isObject(m) || !part(m.from) || !part(m.to) || m.from === m.to)
        return `"${at}.send": from and to ${NO_PART}, and differ.`;
      if (!fits(m, "what", SENT, about.clip))
        return `"${at}.send": "what" is text of at most ${String(SENT)} characters.`;
    }
    for (const m of mark ?? []) {
      if (!isObject(m) || !part(m.on)) return `"${at}.mark": "on" ${NO_PART}.`;
      if (m.as !== "ok" && m.as !== "bad" && m.as !== "ask")
        return `"${at}.mark": "as" is ok, bad or ask.`;
      if (m.text !== undefined && !fits(m, "text", MARKED, about.clip))
        return `"${at}.mark": "text" is at most ${String(MARKED)} characters.`;
    }
    for (const n of note ?? []) {
      if (!isObject(n) || !part(n.on)) return `"${at}.note": "on" ${NO_PART}.`;
      if (!fits(n, "text", NOTED, about.clip))
        return `"${at}.note": "text" is at most ${String(NOTED)} characters.`;
    }
    const look = step.look;
    if (
      look !== undefined &&
      look !== "all" &&
      !(Array.isArray(look) && look.length > 0 && look.every(part))
    )
      return `"${at}.look" is "all" or a list of part ids.`;
    if (lists.some((l) => (l as unknown[]).length > 0)) happens = true;
  }
  return happens ? null : "Nothing happens in it: show, send, mark or note something.";
}

/** What one thing on the phone may be, and how long its text. */
const ON_SCREEN: Record<string, number> = {
  you: 60,
  agent: 60,
  button: 18,
  tag: 26,
  head: 40,
  line: 70,
};
const THINGS = "you, agent, card, button, tap, tag, head, line, field";

/** What's wrong with a screen scene; null when it can be drawn. */
export function checkScreen(scene: Scene, about: About): string | null {
  if (scene.title !== undefined && !fits(scene, "title", 18, about.clip))
    return '"title" is at most 18 characters.';
  if (scene.on !== undefined && scene.on !== "phone" && scene.on !== "window") {
    if (!about.clip) return '"on" is phone or window.';
    delete scene.on;
  }
  const steps = scene.steps;
  // When clipping, steps past the beat's chunks play with its last.
  if (about.clip && Array.isArray(steps) && steps.length > about.chunks) {
    const rest = steps.splice(about.chunks).flat();
    const last: unknown = steps[about.chunks - 1];
    if (Array.isArray(last)) last.push(...rest);
  }
  if (!Array.isArray(steps) || steps.length === 0 || steps.length > about.chunks)
    return `"steps" must list one step per chunk, ${String(about.chunks)} here, each a list, [] when nothing happens.`;
  let happens = false;
  for (const [i, step] of steps.entries()) {
    const at = `steps[${String(i)}]`;
    if (!Array.isArray(step) || (step.length > 2 && !about.clip))
      return `"${at}" is a list of at most 2 things.`;
    for (const it of step as unknown[]) {
      const key = isObject(it) ? Object.keys(it)[0] : undefined;
      if (!isObject(it) || key === undefined || Object.keys(it).length !== 1)
        return `"${at}": each thing is one of ${THINGS}.`;
      const max = ON_SCREEN[key];
      if (max !== undefined) {
        if (!fits(it, key, max, about.clip))
          return `"${at}.${key}" is text of at most ${String(max)} characters.`;
      } else if (key === "tap") {
        if (it.tap !== 1 && it.tap !== 2) return `"${at}.tap" is 1 or 2.`;
      } else if (key === "field") {
        const f = it.field;
        if (
          !Array.isArray(f) ||
          f.length !== 2 ||
          !fits(f, 0, 16, about.clip) ||
          !fits(f, 1, 28, about.clip)
        )
          return `"${at}.field" is a name of at most 16 characters and its value of at most 28.`;
      } else if (key === "card") {
        const card = it.card;
        const rows = isObject(card) ? (card.rows ?? []) : null;
        if (!isObject(card) || !fits(card, "title", 22, about.clip))
          return `"${at}.card.title" is text of at most 22 characters.`;
        if (Array.isArray(rows) && rows.length > 3 && about.clip) rows.length = 3;
        if (!Array.isArray(rows) || rows.length > 3)
          return `"${at}.card.rows" lists at most 3 lines.`;
        for (const j of rows.keys())
          if (!fits(rows, j, 28, about.clip))
            return `"${at}.card.rows[${String(j)}]" is text of at most 28 characters.`;
      } else return `"${at}": each thing is one of ${THINGS}.`;
      happens = true;
    }
  }
  return happens ? null : "Nothing happens in it: put something on the screen.";
}

/** The two kinds that stay, as the agent reads them. */
const STAYING = [
  `picture: what happens between the parts, on the one picture of them that stays all video. {"kind":"picture","steps":[one per chunk, {} or any of {"show":["a"],"send":[{"from":"a","to":"b","what":"≤${String(SENT)}"}],"mark":[{"on":"a","as":"ok|bad|ask","text":"optional, ≤${String(MARKED)}"}],"note":[{"on":"a","text":"≤${String(NOTED)}"}],"cut":[["a","b"]],"look":["a"]}]}. A part appears when first shown or sent to. send moves a message along the line between two parts, 3 a step at most; add "bad":true when it is refused, "lost":true when it never arrives, "many":true for a stream. mark puts a tick, cross or question mark on a part; note writes under it; cut removes a line that was wrong; look points the camera ("all" for the whole picture).`,
  `screen: an example played on a screen. {"kind":"screen","on":"phone or window","title":"≤18","steps":[one per chunk, a list of up to 2 of {"you":"≤60"},{"agent":"≤60"},{"card":{"title":"≤22","rows":["≤28, 3 at most"]}},{"button":"≤18"},{"tap":1},{"tag":"≤26"},{"head":"≤40"},{"line":"≤70"},{"field":["≤16","≤28"]}]}. A phone for a chat; a window for a page, a form or an app, with its heading, lines and named values.`,
];

/** Every kind as one line each, for the agent: its name, its use and its fields. */
export function catalogue(): string {
  return [
    ...STAYING,
    ...KINDS.map((k) => {
      const fields = Object.fromEntries(Object.entries(k.fields).map(([n, f]) => [n, shown(f)]));
      return `${k.kind}: ${k.use}. ${JSON.stringify({ kind: k.kind, ...fields })}`;
    }),
  ].join("\n");
}

/** Registers every kind, so a script may use them. */
export function registerKinds(): void {
  registerSceneKind({ kind: "picture", check: checkPicture });
  registerSceneKind({ kind: "screen", check: checkScreen });
  for (const k of KINDS)
    registerSceneKind({ kind: k.kind, check: (scene, about) => checkScene(k, scene, about.clip) });
}

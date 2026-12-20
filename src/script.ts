/**
 * The script the person's agent proposes for a video, and its checks. The
 * agent states what the doc means first (`understanding`), then what the
 * narrator says (`beats`) and what is shown with each beat (`scenes`). Which
 * scene kinds exist is left open: each is registered with its own check.
 */

import { LOOKS as DRAWN_LOOKS } from "../kit/src/look.ts";

/** Spoken words a second, for both the length check and narration left off. */
export const WORDS_PER_SECOND = 2.5;
/** A caption is one chunk, so a chunk stays short enough to read at a glance. */
export const MAX_CHUNK_WORDS = 16;
// Paraphrase rarely shares five words in a row with its source; past a third, it's read aloud.
export const MAX_REPEATED_SHARE = 0.3;

/** A part of what the doc is about. One with a `col` and a `row` is drawn in the picture, there. */
export type Part = {
  id: string;
  name: string;
  icon?: string;
  col?: number;
  row?: number;
  /** On a line: when it happens. */
  when?: string;
};
/** The picture's grid: columns left to right, rows top to bottom. */
export const GRID = { cols: 5, rows: 3 };
/** Scene kinds that stay across beats and draw the subject itself; every other kind is a card. */
export const DRAWN = new Set(["picture", "screen"]);
/** What counts as drawing rather than labelling: those, and a chart of the doc's numbers. */
const FIGURES = new Set([...DRAWN, "chart"]);
export type Relation = { from: string; to: string; how: string };
/**
 * How the picture lays the parts out, by what the doc is about, and how many
 * it holds: a map of things that pass work between them (each in a cell), a
 * line of stages in order, a stack of layers each resting on the one before,
 * or a ring that comes back to its start. In all but a map, a part's place is
 * its turn in the list.
 */
export const LAYOUTS = { map: 9, line: 7, stack: 5, ring: 8 } as const;
export type Layout = keyof typeof LAYOUTS;
/** The looks a video can have, as the kit draws them (kit/src/look.ts); one is picked per video. */
export const LOOKS: readonly string[] = Object.keys(DRAWN_LOOKS);
/** A look for the next video: any but the last one's, so two in a row don't look alike. */
export function pickLook(last: string | null | undefined, random = Math.random): string {
  const rest = LOOKS.filter((l) => l !== last);
  return rest[Math.min(rest.length - 1, Math.floor(random() * rest.length))] ?? "glow";
}
export type Understanding = {
  /** The one idea the doc is about. */
  idea: string;
  /** Left out, a map. */
  layout?: Layout;
  parts: Part[];
  relations: Relation[];
  /** What people get wrong about it. */
  mistaken: string;
};
export type Beat = { id: string; say: string; chunks: string[] };
/** What is shown with a beat; the fields beyond `kind` belong to the kind. */
export type Scene = { kind: string } & Record<string, unknown>;
export type Script = {
  version: 1;
  title: string;
  understanding: Understanding;
  beats: Beat[];
  /** One scene per beat, by the beat's id. */
  scenes: Record<string, Scene>;
  /** Which look it is drawn in; Anur picks it, not the agent. */
  look?: string;
};

/** What a scene's check may lean on: the parts drawn in the picture, and its beat's chunks. */
/** How much too-long text is cut to fit: only what is near its limit, or all of it. */
export type Clip = "near" | "all";
export type About = {
  parts: Set<string>;
  chunks: number;
  /** Text too long for the screen is cut to fit rather than refused. */
  clip?: Clip;
};
export type SceneKind = { kind: string; check(scene: Scene, about: About): string | null };

const kinds = new Map<string, SceneKind>();

/** Adds a kind of scene a script may use; its check says what's wrong in plain words, or null. */
export function registerSceneKind(k: SceneKind): void {
  kinds.set(k.kind, k);
}

/** Forgets every registered kind; for tests. */
export function clearSceneKinds(): void {
  kinds.clear();
}

export type Checked =
  | { ok: true; script: Script }
  /** `scenes` when nothing else is wrong: the ids of the scenes to write again. */
  | { ok: false; problems: string[]; scenes?: string[] };

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

/** Lowercase words, punctuation dropped. */
export function words(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s']/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/** The share of the narration's runs of five words that also occur in the doc, 0 to 1. */
export function repeatedShare(narration: string, doc: string): number {
  const said = words(narration);
  if (said.length < 5) return 0;
  const grams = (w: string[]) => {
    const out: string[] = [];
    for (let i = 0; i + 5 <= w.length; i++) out.push(w.slice(i, i + 5).join(" "));
    return out;
  };
  const inDoc = new Set(grams(words(doc)));
  const mine = grams(said);
  return mine.filter((g) => inDoc.has(g)).length / mine.length;
}

/** The most words narration may have for a video of `seconds`. */
export const wordsFor = (seconds: number) => Math.ceil(seconds * WORDS_PER_SECOND);
/** The most it is refused at: a sixth over what it's asked for, so a word or two too many still makes a video. */
export const wordsAllowed = (seconds: number) => Math.ceil(wordsFor(seconds) * 1.15);

/**
 * Checks a proposed script against the doc it explains (its text, and the
 * video's length in seconds). Problems are sentences the agent can act on.
 * With `clip`, on-screen text that is too long is cut to fit in the script itself:
 * "near" only what is a little over, "all" whatever its length.
 */
export function checkScript(
  raw: unknown,
  doc: { text: string; seconds: number; clip?: Clip },
): Checked {
  const problems: string[] = [];
  if (!isObject(raw)) return { ok: false, problems: ["The script isn't a JSON object."] };
  if (raw.version !== 1) problems.push('"version" must be 1.');
  if (!text(raw.title)) problems.push('"title" must be a short line of words.');

  const u = raw.understanding;
  const partIds = new Set<string>();
  const placed = new Set<string>();
  const cells = new Set<string>();
  const asked = isObject(u) && typeof u.layout === "string" ? u.layout.toLowerCase() : "map";
  const layout: Layout | null = asked in LAYOUTS ? (asked as Layout) : null;
  if (isObject(u) && u.layout !== undefined) u.layout = layout ?? u.layout;
  if (!isObject(u)) {
    problems.push('"understanding" is missing: say what the doc means before any scene.');
  } else {
    if (!text(u.idea)) problems.push('"understanding.idea" must say the doc\'s one idea.');
    if (!text(u.mistaken))
      problems.push('"understanding.mistaken" must say what people get wrong.');
    if (!Array.isArray(u.parts) || u.parts.length === 0)
      problems.push('"understanding.parts" must list the parts, each with an id and a name.');
    else
      for (const p of u.parts as unknown[]) {
        if (!isObject(p) || !text(p.id) || !text(p.name))
          problems.push("Each part needs an id and a name.");
        else if (partIds.has(p.id)) problems.push(`Part "${p.id}" is listed twice.`);
        else {
          partIds.add(p.id);
          // Off a map, a part's place is its turn in the list.
          if (layout && layout !== "map") {
            placed.add(p.id);
            if (p.when !== undefined && (typeof p.when !== "string" || p.when.length > 14)) {
              if (doc.clip && typeof p.when === "string") p.when = p.when.slice(0, 14);
              else problems.push(`Part "${p.id}": "when" is at most 14 characters.`);
            }
            continue;
          }
          if (p.col === undefined && p.row === undefined) continue;
          const on = (v: unknown, n: number) =>
            Number.isInteger(v) && (v as number) >= 0 && (v as number) < n;
          const cell = `${String(p.col)},${String(p.row)}`;
          if (!on(p.col, GRID.cols) || !on(p.row, GRID.rows))
            problems.push(
              `Part "${p.id}" needs a col from 0 to ${String(GRID.cols - 1)} and a row from 0 to ${String(GRID.rows - 1)}.`,
            );
          else if (cells.has(cell))
            problems.push(`Part "${p.id}" sits where another part is: one part to a cell.`);
          else {
            cells.add(cell);
            placed.add(p.id);
          }
        }
      }
    if (!layout) problems.push('"understanding.layout" is map, line, stack or ring.');
    else if (placed.size > LAYOUTS[layout])
      problems.push(
        `A ${layout} holds ${String(LAYOUTS[layout])} parts at most; this has ${String(placed.size)}.`,
      );
    if (!Array.isArray(u.relations))
      problems.push('"understanding.relations" must be a list, even an empty one.');
    else
      for (const r of u.relations as unknown[]) {
        if (!isObject(r) || !text(r.from) || !text(r.to) || !text(r.how)) {
          problems.push("Each relation needs from, to and how.");
          continue;
        }
        for (const end of [r.from, r.to])
          if (!partIds.has(end))
            problems.push(`A relation names part "${end}", which isn't in the parts.`);
      }
  }

  // What is wrong inside one scene is kept apart: when that is all, only those scenes are asked for again.
  const sceneProblems: string[] = [];
  const wrongScenes = new Set<string>();
  const inScene = (id: string, problem: string) => {
    sceneProblems.push(problem);
    wrongScenes.add(id);
  };
  const beatIds = new Set<string>();
  const chunksOf = new Map<string, number>();
  const said: string[] = [];
  if (!Array.isArray(raw.beats) || raw.beats.length === 0) {
    problems.push('"beats" must list what the narrator says, at least one.');
  } else {
    for (const b of raw.beats as unknown[]) {
      if (!isObject(b) || !text(b.id) || !Array.isArray(b.chunks)) {
        problems.push("Each beat needs an id and what it says, cut into chunks.");
        continue;
      }
      if (beatIds.has(b.id)) problems.push(`Beat "${b.id}" is listed twice.`);
      beatIds.add(b.id);
      const chunks = b.chunks as unknown[];
      if (chunks.length === 0 || !chunks.every(text)) {
        problems.push(`Beat "${b.id}" needs its words cut into chunks of text.`);
        continue;
      }
      // What a beat says is its chunks, one after another: writing it twice only made the agent slower.
      b.say = chunks.join(" ");
      for (const c of chunks)
        if (words(c).length > MAX_CHUNK_WORDS)
          problems.push(
            `Beat "${b.id}" has a chunk over ${String(MAX_CHUNK_WORDS)} words: cut it shorter.`,
          );
      chunksOf.set(b.id, chunks.length);
      said.push(chunks.join(" "));
    }
  }

  if (!isObject(raw.scenes)) {
    problems.push('"scenes" must give one scene per beat, by the beat\'s id.');
  } else {
    for (const id of beatIds) if (!(id in raw.scenes)) inScene(id, `Beat "${id}" has no scene.`);
    for (const [id, s] of Object.entries(raw.scenes)) {
      // A scene for no beat is never drawn, so it is dropped rather than sent back.
      if (!beatIds.has(id)) {
        delete raw.scenes[id];
        continue;
      }
      if (!isObject(s) || !text(s.kind)) {
        inScene(id, `Scene "${id}" needs a kind.`);
        continue;
      }
      const kind = kinds.get(s.kind);
      if (!kind) {
        inScene(id, `Scene "${id}" is of kind "${s.kind}", which Anur can't draw.`);
        continue;
      }
      const problem = kind.check(s as Scene, {
        parts: placed,
        chunks: chunksOf.get(id) ?? 3,
        ...(doc.clip ? { clip: doc.clip } : {}),
      });
      if (problem) inScene(id, `Scene "${id}": ${problem}`);
    }
  }

  const narration = said.join(" ");
  const share = repeatedShare(narration, doc.text);
  if (share > MAX_REPEATED_SHARE)
    problems.push(
      `The narration repeats the doc's own sentences (${String(Math.round(share * 100))}% of it): explain what it means in new words.`,
    );
  const count = words(narration).length;
  if (count > wordsAllowed(doc.seconds))
    problems.push(
      `The narration has ${String(count)} words; a ${String(doc.seconds)} s video fits about ${String(wordsFor(doc.seconds))}.`,
    );

  if (problems.length) return { ok: false, problems: [...problems, ...sceneProblems] };
  if (sceneProblems.length) return { ok: false, problems: sceneProblems, scenes: [...wrongScenes] };
  return { ok: true, script: raw as Script };
}

/** Why a script is a deck of cards rather than a picture, as a sentence for the agent; null when it draws. */
export function mostlyCards(script: Script): string | null {
  const drawn = script.beats.filter((b) => FIGURES.has(script.scenes[b.id]?.kind ?? "")).length;
  return drawn * 2 >= script.beats.length
    ? null
    : `Only ${String(drawn)} of ${String(script.beats.length)} beats are picture, screen or chart scenes: make it at least half, and draw what happens between the parts instead of labelling it.`;
}

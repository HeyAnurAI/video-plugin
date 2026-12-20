/**
 * What the person's agent is asked for a script, and its answer read back as
 * JSON. The scene kinds reach the agent only here, in the one question a
 * video asks; no chat carries them.
 */
import { catalogue } from "./scenes.ts";
import { wordsFor } from "./script.ts";

/** The most of the person's own instructions sent to the agent, in characters. */
export const MAX_STYLE_CHARS = 600;
/** The most of a doc sent to the agent, in characters. */
export const MAX_DOC_CHARS = 80_000;

const SHAPE = `{"version":1,"title":"2 to 6 words","understanding":{"idea":"the one idea, in a sentence","layout":"line, stack, ring or map","parts":[{"id":"a","name":"1 to 3 words","icon":"a Lucide icon name"}],"relations":[{"from":"a","to":"b","how":"a few words"}],"mistaken":"what people get wrong about it"},"beats":[{"id":"b1","chunks":["one spoken sentence","cut into three","short pieces"]}],"scenes":{"b1":{"kind":"..."}}}`;

/** The question for a video of `seconds` about a page; `problems` when its last script was refused. */
export function scriptPrompt(input: {
  page: string;
  text: string;
  seconds: number;
  style?: string;
  problems?: string[];
}): string {
  const wants = input.style?.trim()
    ? `\nThe person asks this of every video; follow it where the rules above allow:\n${input.style.trim().slice(0, MAX_STYLE_CHARS)}\n`
    : "";
  const fix = input.problems?.length
    ? `\nYour last script was refused. Fix these:\n${input.problems.map((p) => `- ${p}`).join("\n")}\n`
    : "";
  return `Write the script for a ${String(input.seconds)}-second video that explains the document below to someone who hasn't read it. Explain what it means; never read it aloud.

Return only JSON, in this shape:
${SHAPE}

- Fill "understanding" first: every beat and scene comes from it.
- At most ${String(wordsFor(input.seconds))} spoken words in all, plain spoken English, in your own words: no sentence from the document. Say numbers as people say them.
- A beat is one spoken sentence, written as its three chunks, and has one scene. The scene changes once on each chunk: a card in the order its fields are listed, a picture or screen by its steps.
- The parts are drawn as one picture that stays; people and outside things are parts too. Its layout is the first of these that fits what the document is about: "line" when it is stages, steps or dates in order (7 parts at most, listed in order, each with a "when" of up to 14 characters if it has one); "stack" when it is layers that each rest on the one before (5 at most, the ground first); "ring" when it is a cycle that comes back to its start (8 at most, in order); else "map", for things that pass work between them (9 at most, each with a "col" 0 to 4 in the order things pass and a "row" 0 to 2, one to a cell).
- Draw, don't label: at least half the beats are picture, screen or chart scenes, showing what happens as it is said. Where the document has a concrete example, play it out. A card kind is for what the picture can't show.
- Text on screen is a few plain words, not code names, and every name and figure in it is the document's: each field's limit is in characters.

Scene kinds:
${catalogue()}
${wants}${fix}
Document (${input.page}):
${input.text.slice(0, MAX_DOC_CHARS)}`;
}

/** Some scenes of a script to write again: the script, those scenes' ids, and what was wrong. */
export type SceneFix = { script: Record<string, unknown>; scenes: string[]; problems: string[] };

/**
 * The question that fixes a few scenes of a script the agent already wrote.
 * It carries their beats and the parts, not the document: a scene only shows
 * what its beat says.
 */
export function fixPrompt(fix: SceneFix): string {
  const s = fix.script as {
    understanding?: { parts?: unknown };
    beats?: unknown;
    scenes?: unknown;
  };
  const mine = new Set(fix.scenes);
  const beats = (Array.isArray(s.beats) ? (s.beats as { id?: unknown; chunks?: unknown }[]) : [])
    .filter((b) => typeof b.id === "string" && mine.has(b.id))
    .map((b) => ({ id: b.id, chunks: b.chunks }));
  const scenes = (s.scenes ?? {}) as Record<string, unknown>;
  const was = Object.fromEntries(fix.scenes.map((id) => [id, scenes[id] ?? null]));
  return `These scenes of a video's script were refused. Write them again.

Return only JSON, in this shape:
{"scenes":{"b1":{"kind":"..."}}}

Fix these:
${fix.problems.map((p) => `- ${p}`).join("\n")}

Their beats; a scene changes once on each chunk:
${JSON.stringify(beats)}

The parts a picture may show, by id:
${JSON.stringify(s.understanding?.parts ?? [])}

The scenes as they were:
${JSON.stringify(was)}

Scene kinds:
${catalogue()}`;
}

/**
 * About how many tokens a video of `seconds` costs for a doc of `chars`
 * characters: the question and the script that comes back, which grows with
 * the words spoken. Fitted to 27 real runs (2026-12-20): the question is about
 * 2.4 characters a token, the script about 1,000 tokens plus 23 a word.
 * A refused script asks twice.
 */
export function estimateTokens(chars: number, seconds: number): number {
  const asked =
    scriptPrompt({ page: "", text: "", seconds }).length + Math.min(chars, MAX_DOC_CHARS);
  const answered = 1_000 + wordsFor(seconds) * 23;
  return Math.round((asked * 0.42 + answered) / 500) * 500;
}

/** The JSON in an agent's answer, whatever it wrote around it; null when there is none. */
export function readAnswer(answer: string | null): unknown {
  if (!answer) return null;
  const from = answer.indexOf("{");
  const to = answer.lastIndexOf("}");
  if (from < 0 || to <= from) return null;
  try {
    return JSON.parse(answer.slice(from, to + 1)) as unknown;
  } catch {
    return null;
  }
}

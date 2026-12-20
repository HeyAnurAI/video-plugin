/**
 * The Video plugin (standard, by Anur): a short video that explains the page
 * in front. The person's own agent proposes a script (script.ts) saying what
 * the doc means, Anur's voice speaks it chunk by chunk (narration.ts), and a
 * renderer draws the frames. Its panel (Mock - Plugin Panel on the Left,
 * frames B) is ready, making or done.
 */
import { access, mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { PanelPiece, PluginContext, PluginInstance, PluginPage } from "@anur/plugin-api";
import { captions } from "./captions.ts";
import {
  GAPS,
  joinWavs,
  SPOKEN_GAPS,
  spread,
  timeline,
  trimQuiet,
  wavSeconds,
  type Timeline,
} from "./narration.ts";
import { estimateTokens, fixPrompt, readAnswer, scriptPrompt, type SceneFix } from "./propose.ts";
import { renderWithKit } from "./render.ts";
import { registerKinds } from "./scenes.ts";
import { kitReady, setUpKit } from "./setup.ts";
import { checkScript, mostlyCards, pickLook, type Script } from "./script.ts";
import {
  beside,
  clock,
  defaultBase,
  lookOf,
  madeBefore,
  newVideoPath,
  pageName,
  videoFolder,
  type Made,
} from "./store.ts";

export type ProposeInput = {
  page: string;
  text: string;
  seconds: number;
  /** How the person wants their videos, in their own words. */
  style?: string;
  /** Who writes it, as the panel's picker kept it; the agent a new chat would run on when left out. */
  pick?: string;
  /** What was wrong with its last script, when it's asked again. */
  problems?: string[];
  /** Asked for some scenes only, when nothing else in its script was wrong. */
  fix?: SceneFix;
  /** Hears what each answer took in tokens, when the agent says. */
  tokens?: (count: number) => void;
  /** Hears who writes it once asked, and again once its answer starts coming. */
  working?: (w: { agent: string; writing: boolean }) => void;
};
export type RenderJob = {
  script: Script;
  timeline: Timeline;
  /** The narration as one WAV, or null for a silent video. */
  audio: string | null;
  out: string;
  onProgress(done: number): void;
  signal: AbortSignal;
};

/** What a video is made with: Anur's voice, the person's agent and the video maker. Tests bring their own. */
export type Needs = {
  /** One line spoken as a WAV, or null when the voice is off. */
  speak(text: string): Promise<Uint8Array | null>;
  voiceReady(): Promise<boolean>;
  /** The agent's script for a page, unchecked. */
  propose(input: ProposeInput): Promise<unknown>;
  /** Writes the MP4 at `out`. */
  render(job: RenderJob): Promise<void>;
  /** Whether the video maker is on this Mac, whole. Left out, it is taken to be. */
  kitReady?(): Promise<boolean>;
  /** Puts the video maker on this Mac, saying how far it is from 0 to 1. */
  setUp?(onProgress: (done: number) => void, signal: AbortSignal): Promise<void>;
};

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** A script's wait for the agent: a long doc and a three-minute video take a while. */
const ASK_MS = 240_000;

/** What a video is made with in the app: the context's voice and agent, and the video maker on this Mac. */
export function needsFrom(ctx: PluginContext): Needs {
  return {
    speak: (text) => ctx.voice.speak(text),
    voiceReady: () => ctx.voice.ready(),
    propose: async (input) => {
      const answer = await ctx.ask(input.fix ? fixPrompt(input.fix) : scriptPrompt(input), {
        timeoutMs: ASK_MS,
        ...(input.pick ? { pick: input.pick } : {}),
        ...(input.tokens ? { tokens: input.tokens } : {}),
        ...(input.working ? { working: input.working } : {}),
      });
      if (answer === null)
        throw new Error("your agent didn't answer. Check it's connected, then try again.");
      return readAnswer(answer);
    },
    render: renderWithKit(),
    kitReady: () => kitReady(),
    setUp: (onProgress, signal) => setUpKit({ onProgress, signal }),
  };
}

type View =
  | { at: "ready" }
  | {
      at: "making";
      page: string;
      step: 0 | 1 | 2 | 3;
      narration: boolean;
      voiced: [number, number];
      drawn: number;
      /** The agent writing the script, from when it was first asked. */
      writer?: { agent: string; since: number; writing: boolean } | undefined;
    }
  /** `used`: the tokens its script took, known only for a video just made. */
  | { at: "done"; file: string; page: string; title: string; used?: number };

/** A sentence to show the person, not a fault. */
class Said extends Error {}

/** The beat being voiced, counted from 1, and how many there are. */
const speaking = ([done, of]: [number, number]) => [Math.min(done + 1, of), of];

type Step = Extract<PanelPiece, { type: "steps" }>["steps"][number];

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** How long a deleted video waits for Undo before it goes to the Trash. */
export const UNDO_MS = 8000;

export function activate(
  ctx: PluginContext,
  opts: {
    needs?: Partial<Needs>;
    base?: string;
    undoMs?: number;
    /** Picks the look; chance, unless a test says. */
    random?: () => number;
  } = {},
): PluginInstance {
  const needs = opts.needs ?? needsFrom(ctx);
  registerKinds();
  const folder = videoFolder(opts.base ?? defaultBase(), ctx.folder);
  let view: View = { at: "ready" };
  let notes: string[] = [];
  let made: Made[] = [];
  /** A video deleted moments ago: off the list, put in the Trash once Undo has had its time. */
  let deleting: { files: string[]; timer: ReturnType<typeof setTimeout> } | null = null;
  let job: AbortController | null = null;
  /** The video maker on this Mac: there, on its way (0 to 1), or why it isn't. */
  let kit: { at: "ready" } | { at: "coming"; done: number } | { at: "failed"; why: string } =
    needs.setUp ? { at: "coming", done: 0 } : { at: "ready" };
  const settingUp = new AbortController();
  /** The page in front's size in characters, read once per page, for the token estimate. */
  let size: { path: string; chars: number } | null = null;

  const narrationOn = () => ctx.setting<boolean>("narration");
  const missing = () => {
    const out: string[] = [];
    if (!needs.propose) out.push("Anur can't ask your agent for a script here yet.");
    if (!needs.render) out.push("Anur can't draw videos here yet.");
    if (narrationOn() && (!needs.speak || !needs.voiceReady))
      out.push("Anur's voice isn't here yet. Turn Narration off for a silent video.");
    if (kit.at === "coming")
      out.push(`Getting the video maker ready: ${String(Math.round(kit.done * 100))}%`);
    if (kit.at === "failed") out.push(`The video maker couldn't be set up: ${kit.why}`);
    return out;
  };

  const noteRows = (): PanelPiece[] =>
    notes.slice(0, 5).map((n) => ({ type: "text", value: cut(n, 400) }));
  const deletedRows = (): PanelPiece[] =>
    deleting
      ? [
          { type: "text", value: "Video deleted" },
          { type: "buttons", buttons: [{ action: "undo", label: "Undo" }] },
        ]
      : [];
  /** Under a video: how long it is, and what its script took when it was just made. */
  const aboutDone = (v: Extract<View, { at: "done" }>): PanelPiece[] => {
    const seconds = made.find((m) => m.file === v.file)?.seconds ?? null;
    const words = [
      ...(seconds === null ? [] : [clock(seconds)]),
      ...(v.used ? [`${v.used.toLocaleString("en-US")} tokens`] : []),
    ];
    return words.length ? [{ type: "text", value: words.join(" · "), quiet: true }] : [];
  };
  const list = (): PanelPiece[] => {
    const rows = made
      .filter((m) => m.file.length <= 400 && !deleting?.files.includes(m.file))
      .slice(0, 100)
      .map((m) => ({ id: m.file, label: cut(m.label, 120), detail: m.detail }));
    return rows.length
      ? [
          {
            type: "list",
            title: "Earlier videos",
            action: "open",
            remove: { action: "delete", label: "Delete video" },
            rows,
          },
        ]
      : [];
  };

  const status = () => {
    if (view.at !== "making") return null;
    const [n, of] = speaking(view.voiced);
    const words = [
      "writing the script",
      `voicing ${String(n)} of ${String(of)}`,
      `drawing the frames ${String(Math.round(view.drawn * 100))}%`,
      "joining",
    ][view.step];
    return `Video: ${words ?? ""}`;
  };

  function draw() {
    const pieces: PanelPiece[] = [];
    if (view.at === "making") {
      const v = view;
      const state = (i: number): Step["state"] =>
        i < v.step ? "done" : i === v.step ? "now" : "todo";
      const voicing = { label: "Voicing", state: state(1) };
      // The agent at work under its step, as a chat shows it.
      const writer = v.step === 0 ? v.writer : undefined;
      const steps: Step[] = [
        {
          label: v.step > 0 ? "Script written" : "Writing the script",
          state: state(0),
          ...(writer
            ? {
                working: {
                  agent: writer.agent,
                  since: writer.since,
                  ...(writer.writing ? { doing: "Writing…" } : {}),
                },
              }
            : {}),
        },
        ...(!v.narration
          ? []
          : v.step === 1
            ? [{ ...voicing, detail: speaking(v.voiced).map(String).join(" of ") }]
            : [voicing]),
        { label: "Drawing the frames", state: state(2) },
        { label: "Joining", state: state(3) },
      ];
      const progress = [0, 0.2, 0.5, 0.9][v.step] ?? 0;
      const within =
        v.step === 1
          ? (v.voiced[0] / Math.max(1, v.voiced[1])) * 0.3
          : v.step === 2
            ? v.drawn * 0.4
            : 0;
      pieces.push(
        { type: "text", value: "Generating video" },
        {
          type: "steps",
          steps,
          progress: Math.min(1, progress + within),
        },
        { type: "buttons", buttons: [{ action: "stop", label: "Stop" }] },
      );
      ctx.panel(pieces);
      ctx.status({
        text: status() ?? "Video",
        tone: "busy",
        actions: [{ id: "stop", label: "Stop" }],
      });
      return;
    }
    if (view.at === "done") {
      pieces.push(
        ...noteRows(),
        ...deletedRows(),
        { type: "media", kind: "video", file: view.file, label: cut(view.title, 80) },
        ...aboutDone(view),
        {
          type: "buttons",
          buttons: [
            { action: "reveal", label: "Show in Finder" },
            { action: "again", label: "Generate again" },
          ],
        },
        // The way back to the options, for a video of the page in front.
        // The trash sits here, where two buttons above would be squeezed onto two lines.
        {
          type: "buttons",
          buttons: [
            { action: "new", label: "New video" },
            { action: "delete", label: "Delete video", icon: "trash" },
          ],
        },
        ...list(),
      );
      ctx.panel(pieces);
      return;
    }
    const page = ctx.page();
    const cant = missing();
    const seconds = Number(ctx.setting<string>("length")) || 15;
    // The page is named on the page itself; the panel says only what a video of it costs.
    const tokens =
      page && size?.path === page.path
        ? `~${estimateTokens(size.chars, seconds).toLocaleString("en-US")} tokens`
        : null;
    pieces.push(
      ...noteRows(),
      ...deletedRows(),
      ...(page ? [] : [{ type: "text" as const, value: "Open a page to generate a video of it." }]),
      { type: "setting", key: "length" },
      { type: "setting", key: "narration", needs: "voice" },
      { type: "agent", key: "model" },
      { type: "setting", key: "style" },
      ...cant.map((c): PanelPiece => ({ type: "text", value: c })),
      ...(kit.at === "failed"
        ? [{ type: "buttons" as const, buttons: [{ action: "setup", label: "Try again" }] }]
        : []),
      ...(page && cant.length === 0
        ? [
            {
              type: "buttons" as const,
              buttons: [{ action: "make", label: "Generate video", primary: true }],
              ...(tokens ? { note: tokens } : {}),
            },
          ]
        : []),
      ...list(),
    );
    ctx.panel(pieces);
  }

  /** Reads how long the page in front is, once, so the estimate can be shown. */
  async function measure() {
    const page = ctx.page();
    if (!page || size?.path === page.path) return;
    const chars = await page.read().then(
      (t) => t.length,
      () => null,
    );
    if (chars === null || ctx.page()?.path !== page.path) return;
    size = { path: page.path, chars };
    if (view.at === "ready") draw();
  }

  /** Gets the video maker onto this Mac when it isn't, showing how far it is. */
  async function setUp() {
    const put = needs.setUp;
    if (!put) return;
    if (await needs.kitReady?.().catch(() => false)) {
      kit = { at: "ready" };
      draw();
      return;
    }
    kit = { at: "coming", done: 0 };
    draw();
    try {
      await put((done) => {
        // Drawn again only when the number shown changes.
        if (kit.at !== "coming" || Math.round(done * 100) === Math.round(kit.done * 100)) return;
        kit = { at: "coming", done };
        if (view.at === "ready") draw();
      }, settingUp.signal);
      kit = { at: "ready" };
    } catch (e) {
      if (settingUp.signal.aborted) return;
      kit = { at: "failed", why: cut(e instanceof Error ? e.message : String(e), 200) };
    }
    if (view.at === "ready") draw();
  }

  async function refresh() {
    made = await madeBefore(folder);
    draw();
    await measure();
  }

  /** Puts the video deleted moments ago in the Trash, with its script and captions. */
  async function trashDeleted() {
    const d = deleting;
    if (!d) return;
    clearTimeout(d.timer);
    deleting = null;
    let failed = false;
    for (const f of d.files) {
      if (
        !(await access(f).then(
          () => true,
          () => false,
        ))
      )
        continue;
      await ctx.trash(f).catch(() => {
        failed = true;
      });
    }
    if (failed) notes = ["The video couldn't be moved to the Trash."];
    await refresh();
  }

  /** The agent's script, asked again once with what was wrong. */
  async function propose(
    page: PluginPage,
    seconds: number,
    signal: AbortSignal,
    tokens: (count: number) => void,
    working: (w: { agent: string; writing: boolean }) => void,
  ): Promise<Script> {
    const ask = needs.propose;
    if (!ask) throw new Said("Anur can't ask your agent for a script here yet.");
    const text = await page.read();
    const style = ctx.setting<string>("style").trim();
    const pick = ctx.setting<string>("model");
    const input = {
      page: page.path,
      text,
      seconds,
      ...(style ? { style } : {}),
      ...(pick ? { pick } : {}),
      tokens,
      working,
    };
    // Asking again costs as long as asking: text a little too long is cut to fit instead.
    const first = await ask(input);
    let checked = checkScript(first, { text, seconds, clip: "near" });
    // A script that holds up but is a deck of cards is asked again too; a second one is taken as it is.
    const cards = checked.ok ? mostlyCards(checked.script) : null;
    if (
      !checked.ok &&
      checked.scenes &&
      isRecord(first) &&
      isRecord(first.scenes) &&
      !signal.aborted
    ) {
      // Only some scenes are wrong: just those are written again, without the document.
      const fix = { script: first, scenes: checked.scenes, problems: checked.problems };
      const answer = await ask({ ...input, fix });
      const fixed = isRecord(answer) && isRecord(answer.scenes) ? answer.scenes : answer;
      for (const id of checked.scenes)
        if (isRecord(fixed) && isRecord(fixed[id])) first.scenes[id] = fixed[id];
      checked = checkScript(first, { text, seconds, clip: "all" });
    } else if ((!checked.ok || cards) && !signal.aborted) {
      const problems = checked.ok ? [cards ?? ""] : checked.problems;
      // The second is taken with whatever is too long cut to fit.
      const again = checkScript(await ask({ ...input, problems }), { text, seconds, clip: "all" });
      if (again.ok || !checked.ok) checked = again;
    }
    if (!checked.ok)
      throw new Said(
        ["Your agent's script didn't hold up, twice:", ...checked.problems].join("\n"),
      );
    // Its look is Anur's pick, not the agent's: any but the last video's here.
    const last = made[0] ? await lookOf(made[0].file) : null;
    return { ...checked.script, look: pickLook(last, opts.random) };
  }

  /** Makes a video: from a new script for the page in front, or again from a saved one into `out`. */
  async function make(from: { page: PluginPage } | { script: Script; out: string; page: string }) {
    const controller = new AbortController();
    job?.abort();
    job = controller;
    const { signal } = controller;
    const mine = () => job === controller;
    const stopped = () => {
      if (signal.aborted) throw new Said("");
    };
    const before = view;
    const pageLabel = "script" in from ? from.page : pageName(from.page.path);
    const narration = narrationOn();
    const making = {
      at: "making" as const,
      page: pageLabel,
      step: 0 as 0 | 1 | 2 | 3,
      narration,
      voiced: [0, 0] as [number, number],
      drawn: 0,
      writer: undefined as { agent: string; since: number; writing: boolean } | undefined,
    };
    const show = () => {
      if (mine()) {
        view = { ...making };
        draw();
      }
    };
    notes = [];
    let temp: string | null = null;
    try {
      if (narration && !(await needs.voiceReady?.()))
        throw new Said("Anur's voice is off. Turn it on, or turn Narration off.");
      const render = needs.render;
      if (!render) throw new Said("Anur can't draw videos here yet.");
      if (kit.at !== "ready") throw new Said("The video maker isn't ready yet.");
      show();
      const seconds = Number(ctx.setting<string>("length")) || 15;
      // Every answer counts, a script asked again too.
      let used = 0;
      const script =
        "script" in from
          ? from.script
          : await propose(
              from.page,
              seconds,
              signal,
              (n) => {
                used += n;
              },
              // Timed from the first ask, a script asked again too.
              (w) => {
                making.writer = { ...w, since: making.writer?.since ?? Date.now() };
                show();
              },
            );
      stopped();

      let lengths: number[][] | undefined;
      let audio: Uint8Array | null = null;
      if (narration) {
        const speak = needs.speak;
        if (!speak)
          throw new Said("Anur's voice isn't here yet. Turn Narration off for a silent video.");
        making.step = 1;
        making.voiced = [0, script.beats.length];
        show();
        // A beat is spoken whole, as one sentence; its chunks share its length.
        const wavs: Uint8Array[][] = [];
        lengths = [];
        // Three beats are voiced at a time; each keeps its place.
        const beats = script.beats;
        const lines: Uint8Array[] = [];
        let next = 0;
        const voice = async () => {
          for (let i = next++; i < beats.length; i = next++) {
            const wav = await speak(beats[i]?.say ?? "");
            stopped();
            if (!wav)
              throw new Said(
                "Anur's voice went off while voicing. Turn it on and generate it again.",
              );
            lines[i] = trimQuiet(wav);
            making.voiced = [making.voiced[0] + 1, making.voiced[1]];
            show();
          }
        };
        await Promise.all([voice(), voice(), voice()]);
        for (const [i, beat] of beats.entries()) {
          const line = lines[i] ?? new Uint8Array();
          wavs.push([line]);
          lengths.push(spread(beat.chunks, wavSeconds(line)));
        }
        audio = joinWavs(wavs, SPOKEN_GAPS);
      }
      const t = timeline(script.beats, lengths, narration ? SPOKEN_GAPS : GAPS);

      await mkdir(folder, { recursive: true });
      temp = await mkdtemp(path.join(folder, ".making-"));
      const files = {
        mp4: path.join(temp, "video.mp4"),
        json: path.join(temp, "video.json"),
        vtt: path.join(temp, "video.vtt"),
      };
      const wav = path.join(temp, "narration.wav");
      if (audio) await writeFile(wav, audio);
      await writeFile(files.json, `${JSON.stringify(script, null, 2)}\n`);
      await writeFile(files.vtt, captions(t));
      making.step = 2;
      show();
      await render({
        script,
        timeline: t,
        audio: audio ? wav : null,
        out: files.mp4,
        signal,
        onProgress: (done) => {
          // The frames are drawn; what's left is joining them with the sound.
          making.drawn = Math.max(0, Math.min(1, done));
          if (making.drawn >= 1) making.step = 3;
          show();
        },
      });
      stopped();
      const stem =
        "script" in from ? from.out.replace(/\.mp4$/, "") : newVideoPath(folder, from.page.path);
      // The video last, so "Earlier videos" never lists one without its script.
      await rename(files.json, `${stem}.json`);
      await rename(files.vtt, `${stem}.vtt`);
      await rename(files.mp4, `${stem}.mp4`);
      if (mine())
        view = {
          at: "done",
          file: `${stem}.mp4`,
          page: pageLabel,
          title: script.title,
          ...(used > 0 ? { used } : {}),
        };
    } catch (e) {
      if (mine() && !signal.aborted) {
        view = before.at === "done" ? before : { at: "ready" };
        const message = e instanceof Error ? e.message : String(e);
        notes =
          e instanceof Said ? message.split("\n") : [`Couldn't generate the video: ${message}`];
      }
    } finally {
      if (temp) await rm(temp, { recursive: true, force: true });
      if (mine()) {
        job = null;
        ctx.status(null);
        await refresh();
      }
    }
  }

  async function open(file: string) {
    try {
      const script = JSON.parse(await readFile(beside(file, ".json"), "utf8")) as Script;
      const label = made.find((m) => m.file === file)?.label ?? path.basename(file, ".mp4");
      view = { at: "done", file, page: label, title: script.title };
      notes = [];
    } catch {
      view = { at: "ready" };
      notes = ["That video is gone, or its script is."];
    }
    await refresh();
  }

  const stopPage = ctx.onPage(() => {
    if (view.at === "making") return;
    view = { at: "ready" };
    notes = [];
    draw();
    void measure();
  });
  void refresh();
  void setUp();

  return {
    actions: {
      make: () => {
        const page = ctx.page();
        if (!page || job) return Promise.resolve(undefined);
        void make({ page });
        return Promise.resolve(undefined);
      },
      again: async () => {
        if (view.at !== "done" || job) return undefined;
        const { file, page } = view;
        const raw: unknown = await readFile(beside(file, ".json"), "utf8")
          .then((s) => JSON.parse(s) as unknown)
          .catch(() => null);
        const checked = checkScript(raw, { text: "", seconds: Infinity, clip: "all" });
        if (!checked.ok) {
          notes = ["This video's script is gone or broken, so it can't be generated again."];
          draw();
          return undefined;
        }
        void make({ script: checked.script, out: file, page });
        return undefined;
      },
      stop: () => {
        job?.abort();
        job = null;
        view = { at: "ready" };
        notes = [];
        ctx.status(null);
        draw();
        return Promise.resolve(undefined);
      },
      setup: async () => {
        if (kit.at === "failed") await setUp();
        return undefined;
      },
      new: () => {
        if (view.at !== "done" || job) return Promise.resolve(undefined);
        view = { at: "ready" };
        notes = [];
        draw();
        void measure();
        return Promise.resolve(undefined);
      },
      reveal: async () => {
        if (view.at !== "done") return undefined;
        const r = await ctx.run("open", ["-R", view.file]);
        if (r.code !== 0) {
          notes = ["Finder couldn't show the video."];
          draw();
        }
        return undefined;
      },
      open: async (file) => {
        if (file && !job) await open(file);
        return undefined;
      },
      // Off the list at once, in the Trash after a few seconds: Undo brings it back until then.
      delete: async (file) => {
        const mp4 = file ?? (view.at === "done" ? view.file : null);
        if (!mp4 || job) return undefined;
        await trashDeleted();
        deleting = {
          files: [mp4, beside(mp4, ".json"), beside(mp4, ".vtt")],
          timer: setTimeout(() => void trashDeleted(), opts.undoMs ?? UNDO_MS),
        };
        if (view.at === "done" && view.file === mp4) {
          view = { at: "ready" };
          void measure();
        }
        notes = [];
        draw();
        return undefined;
      },
      undo: () => {
        if (deleting) {
          clearTimeout(deleting.timer);
          deleting = null;
          draw();
        }
        return Promise.resolve(undefined);
      },
    },
    settingsChanged: () => {
      if (view.at === "ready") draw();
    },
    stop: () => {
      job?.abort();
      settingUp.abort();
      void trashDeleted();
      stopPage();
    },
  };
}

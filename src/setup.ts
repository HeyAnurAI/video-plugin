/**
 * Puts the video maker on this Mac, as voice fetches its own files: nothing
 * of it comes with Anur. The scenes and the render script are in the plugin's
 * file; what runs them is fetched from where its makers publish it (npm, and
 * the browser from Google) and checked against the hashes they published. It
 * all sits in the plugin's own folder, which Anur removes with the plugin.
 */
import { execFile, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { PACK, type KitPackage, type Pack } from "./pack.ts";

/** Where the video maker lives: beside this plugin's file. */
export const kitDir = () => path.join(path.dirname(fileURLToPath(import.meta.url)), "kit");

const READY = "ready.json";
/** How much of the wait the packages are; the rest is the browser, far the larger. */
const PACKAGES_SHARE = 0.15;
// The renderer asks for the page's source map, only to explain a fault; an empty one will do.
const NO_MAP = '{"version":3,"sources":[],"names":[],"mappings":""}';

const unpacked = (data: string) => gunzipSync(Buffer.from(data, "base64"));
const text = (file: string) => readFile(file, "utf8").catch(() => null);

/** Whether this plugin's own video maker is in `dir`, whole. */
export async function kitReady(dir = kitDir(), pack = PACK): Promise<boolean> {
  return pack !== null && (await text(path.join(dir, READY))) === pack.version;
}

export type SetUp = {
  /** How far it is, 0 to 1. */
  onProgress(done: number): void;
  signal: AbortSignal;
  dir?: string;
  pack?: Pack | null;
  /** What runs the render script: Anur's own program, unless a test says. */
  node?: string;
  arch?: string;
  fetch?: typeof fetch;
};

/** One package from npm into its folder, only if it is the file its makers published. */
async function fetchPackage(dir: string, p: KitPackage, o: SetUp): Promise<void> {
  if (!p.into.startsWith("node_modules/") || p.into.includes(".."))
    throw new Error(`${p.into} isn't a place for a package.`);
  const res = await (o.fetch ?? fetch)(p.url, { signal: o.signal });
  if (!res.ok) throw new Error(`${p.url}: ${String(res.status)}`);
  const bytes = Buffer.from(await res.arrayBuffer());
  const [algo, sum] = (p.integrity.split(" ")[0] ?? "").split(/-(.*)/s);
  if (!algo || !sum || createHash(algo).update(bytes).digest("base64") !== sum)
    throw new Error(`${p.url} isn't the file its makers published.`);
  const into = path.join(dir, p.into);
  await mkdir(into, { recursive: true });
  const archive = `${into}.tgz`;
  await writeFile(archive, bytes);
  // npm's archives hold everything under one folder, `package`.
  await new Promise<void>((resolve, reject) => {
    execFile(
      "/usr/bin/tar",
      ["-xzf", archive, "--strip-components", "1", "-C", into],
      { signal: o.signal },
      (err) => {
        if (err) reject(err);
        else resolve();
      },
    );
  });
  await rm(archive, { force: true });
}

/** The browser the scenes are drawn with, fetched by the renderer itself; `percent` as it comes. */
function fetchBrowser(dir: string, o: SetUp, onPercent: (p: number) => void): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(o.node ?? process.execPath, ["render.mjs", "--browser"], {
      cwd: dir,
      env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    const stop = () => child.kill();
    o.signal.addEventListener("abort", stop, { once: true });
    let said = "";
    child.stdout.on("data", (bytes: Buffer) => {
      for (const m of bytes.toString("utf8").matchAll(/^browser (\d+)/gm)) onPercent(Number(m[1]));
    });
    child.stderr.on("data", (bytes: Buffer) => {
      said = (said + bytes.toString("utf8")).slice(-2000);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      o.signal.removeEventListener("abort", stop);
      if (code === 0) resolve();
      else reject(new Error(said.trim().split("\n").pop() ?? "the browser couldn't be fetched."));
    });
  });
}

type Going = { run: Promise<void>; stop: AbortController; watching: Set<SetUp> };
/** The one setup under way for a folder: two of Anur's windows share it instead of racing. */
const going = new Map<string, Going>();

/**
 * Sets the video maker up, joining a setup already under way for the same
 * folder. A caller that stops only stops watching; the setup itself stops
 * when nobody is left watching it.
 */
export function setUpKit(o: SetUp): Promise<void> {
  const dir = o.dir ?? kitDir();
  let g = going.get(dir);
  if (!g) {
    const stop = new AbortController();
    const watching = new Set<SetUp>();
    const all: SetUp = {
      ...o,
      dir,
      signal: stop.signal,
      onProgress: (done) => {
        for (const w of watching) w.onProgress(done);
      },
    };
    const mine: Going = {
      stop,
      watching,
      run: setUp(all).finally(() => {
        if (going.get(dir) === mine) going.delete(dir);
      }),
    };
    going.set(dir, (g = mine));
  }
  const shared = g;
  shared.watching.add(o);
  return new Promise<void>((resolve, reject) => {
    const leave = () => {
      shared.watching.delete(o);
      if (shared.watching.size === 0) shared.stop.abort();
      reject(new Error("Stopped."));
    };
    if (o.signal.aborted) {
      leave();
      return;
    }
    o.signal.addEventListener("abort", leave, { once: true });
    shared.run.then(resolve, reject).finally(() => {
      o.signal.removeEventListener("abort", leave);
    });
  });
}

/**
 * Sets the video maker up in `dir`, or finishes a setup that was cut short:
 * what is already whole is kept. Our own files are written every time, being
 * small; the packages only when their list changed; the browser only when
 * the renderer says it lacks it.
 */
async function setUp(o: SetUp): Promise<void> {
  const pack = o.pack === undefined ? PACK : o.pack;
  if (!pack) throw new Error("this build of the plugin carries no video maker.");
  const dir = o.dir ?? kitDir();
  const arch = o.arch ?? process.arch;
  const packages = pack.packages[arch];
  if (!packages) throw new Error(`the video maker doesn't run on this Mac's processor (${arch}).`);

  await mkdir(path.join(dir, "build"), { recursive: true });
  await rm(path.join(dir, READY), { force: true });
  await writeFile(path.join(dir, "package.json"), '{ "private": true, "type": "module" }\n');
  await writeFile(path.join(dir, "render.mjs"), unpacked(pack.render));
  for (const [name, data] of Object.entries(pack.page))
    await writeFile(path.join(dir, "build", path.basename(name)), unpacked(data));
  await writeFile(path.join(dir, "build", "bundle.js.map"), NO_MAP);

  const modules = path.join(dir, "node_modules");
  const fetched = path.join(modules, ".fetched");
  const want = createHash("sha256").update(JSON.stringify(packages)).digest("hex");
  if ((await text(fetched)) !== want) {
    // Another list than last time: the old packages go, and the browser that came with them.
    await rm(modules, { recursive: true, force: true });
    let done = 0;
    const left = [...packages];
    const worker = async () => {
      for (let p = left.shift(); p; p = left.shift()) {
        await fetchPackage(dir, p, o);
        o.onProgress((PACKAGES_SHARE * ++done) / packages.length);
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    await writeFile(fetched, want);
  }
  o.onProgress(PACKAGES_SHARE);
  await fetchBrowser(dir, o, (p) => {
    o.onProgress(PACKAGES_SHARE + ((1 - PACKAGES_SHARE) * p) / 100);
  });
  await writeFile(path.join(dir, READY), pack.version);
  o.onProgress(1);
}

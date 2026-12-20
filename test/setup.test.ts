import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import type { Pack } from "../src/pack.ts";
import { kitReady, setUpKit } from "../src/setup.ts";

const temp = () => mkdtempSync(path.join(tmpdir(), "anur-kit-"));
const packed = (s: string) => gzipSync(Buffer.from(s)).toString("base64");

/** An archive as npm publishes one: everything under `package/`. */
function archive(files: Record<string, string>): Buffer {
  const dir = temp();
  for (const [name, body] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, "package", name)), { recursive: true });
    writeFileSync(path.join(dir, "package", name), body);
  }
  execFileSync("/usr/bin/tar", ["-czf", "p.tgz", "package"], { cwd: dir });
  return readFileSync(path.join(dir, "p.tgz"));
}
const integrity = (b: Buffer) => `sha512-${createHash("sha512").update(b).digest("base64")}`;

/** A video maker whose render script only says a browser came; one package, served from memory. */
function kit(over: Partial<Pack> = {}) {
  const tgz = archive({ "package.json": '{"name":"ws"}', "lib/index.js": "export {};" });
  const pack: Pack = {
    version: "v1",
    render: packed(
      'if (process.argv[2] === "--browser") { console.log("browser 50"); console.log("browser 100"); console.log("done"); } else process.exit(3);',
    ),
    page: { "index.html": packed("<html></html>"), "bundle.js": packed("scenes();") },
    packages: {
      arm64: [
        { into: "node_modules/ws", url: "https://npm.test/ws.tgz", integrity: integrity(tgz) },
      ],
    },
    ...over,
  };
  const asked: string[] = [];
  const serve = ((url: string) => {
    asked.push(url);
    return Promise.resolve(new Response(tgz));
  }) as unknown as typeof fetch;
  return { pack, asked, serve };
}

const setUp = (dir: string, k: ReturnType<typeof kit>, seen: number[] = []) =>
  setUpKit({
    dir,
    pack: k.pack,
    arch: "arm64",
    node: process.execPath,
    fetch: k.serve,
    signal: new AbortController().signal,
    onProgress: (d) => seen.push(d),
  });

describe("setting the video maker up", () => {
  it("writes its own files, fetches and checks the packages, and gets the browser", async () => {
    const dir = path.join(temp(), "kit");
    const k = kit();
    const seen: number[] = [];
    expect(await kitReady(dir, k.pack)).toBe(false);
    await setUp(dir, k, seen);
    expect(readFileSync(path.join(dir, "build", "bundle.js"), "utf8")).toBe("scenes();");
    expect(existsSync(path.join(dir, "build", "bundle.js.map"))).toBe(true);
    expect(readFileSync(path.join(dir, "node_modules", "ws", "lib", "index.js"), "utf8")).toBe(
      "export {};",
    );
    expect(existsSync(path.join(dir, "node_modules", "ws.tgz"))).toBe(false);
    expect(k.asked).toEqual(["https://npm.test/ws.tgz"]);
    // It only ever moves forward, and ends whole.
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    expect(seen.at(-1)).toBe(1);
    expect(await kitReady(dir, k.pack)).toBe(true);
  });

  it("keeps the packages when only the scenes changed, and fetches again when the list did", async () => {
    const dir = path.join(temp(), "kit");
    const k = kit();
    await setUp(dir, k);
    const scenes = {
      ...k,
      pack: { ...k.pack, version: "v2", page: { "bundle.js": packed("new();") } },
    };
    expect(await kitReady(dir, scenes.pack)).toBe(false);
    await setUp(dir, scenes);
    expect(k.asked).toHaveLength(1);
    expect(readFileSync(path.join(dir, "build", "bundle.js"), "utf8")).toBe("new();");
    expect(await kitReady(dir, scenes.pack)).toBe(true);
    const first = k.pack.packages.arm64?.[0];
    if (!first) throw new Error("no package");
    const moved = {
      ...k,
      pack: {
        ...k.pack,
        version: "v3",
        packages: { arm64: [{ ...first, into: "node_modules/ws2" }] },
      },
    };
    await setUp(dir, moved);
    expect(k.asked).toHaveLength(2);
    expect(existsSync(path.join(dir, "node_modules", "ws"))).toBe(false);
    expect(existsSync(path.join(dir, "node_modules", "ws2", "package.json"))).toBe(true);
  });

  it("is set up once when two windows ask at the same time, and goes on while one still watches", async () => {
    const dir = path.join(temp(), "kit");
    const k = kit();
    const left = new AbortController();
    const one = setUpKit({
      dir,
      pack: k.pack,
      arch: "arm64",
      node: process.execPath,
      fetch: k.serve,
      signal: left.signal,
      onProgress: () => undefined,
    });
    const seen: number[] = [];
    const two = setUp(dir, k, seen);
    left.abort();
    await expect(one).rejects.toThrow("Stopped.");
    await two;
    expect(k.asked).toHaveLength(1);
    expect(seen.at(-1)).toBe(1);
    expect(await kitReady(dir, k.pack)).toBe(true);
  });

  it("refuses a package that isn't the one its makers published, and isn't ready after", async () => {
    const dir = path.join(temp(), "kit");
    const k = kit();
    const first = k.pack.packages.arm64?.[0];
    if (!first) throw new Error("no package");
    const forged = {
      ...k,
      pack: {
        ...k.pack,
        packages: { arm64: [{ ...first, integrity: integrity(Buffer.from("another file")) }] },
      },
    };
    await expect(setUp(dir, forged)).rejects.toThrow(/isn't the file its makers published/);
    expect(existsSync(path.join(dir, "node_modules", "ws"))).toBe(false);
    expect(await kitReady(dir, forged.pack)).toBe(false);
    // Nor on a processor it has no packages for, nor when the browser can't be fetched.
    await expect(
      setUpKit({
        dir,
        pack: k.pack,
        arch: "riscv",
        signal: new AbortController().signal,
        onProgress: () => undefined,
      }),
    ).rejects.toThrow(/doesn't run on this Mac's processor/);
    const noBrowser = {
      ...k,
      pack: { ...k.pack, render: packed('console.error("no network"); process.exit(1);') },
    };
    await expect(setUp(dir, noBrowser)).rejects.toThrow(/no network/);
    expect(await kitReady(dir, noBrowser.pack)).toBe(false);
  });
});

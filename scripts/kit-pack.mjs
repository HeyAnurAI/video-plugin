/**
 * The video maker as the plugin carries it: the render script and the scenes'
 * page (built here, a few hundred KB packed), and the list of what a Mac
 * fetches from npm to run them. `version` names this exact video maker, so a
 * Mac knows when to set it up again.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { kitPackages } from "./kit-packages.mjs";

const kit = path.resolve(import.meta.dirname, "..", "kit");
const packed = (file) => gzipSync(readFileSync(file), { level: 9 }).toString("base64");

export function kitPack() {
  if (!existsSync(path.join(kit, "node_modules", "@remotion", "bundler")))
    throw new Error("The kit's packages aren't installed: run `npm ci` in kit/ first.");
  execFileSync("node", ["bundle.mjs"], { cwd: kit, stdio: ["ignore", "ignore", "inherit"] });
  const lock = path.join(kit, "package-lock.json");
  const pack = {
    render: packed(path.join(kit, "render.mjs")),
    // The page is these two files; its other chunks are the studio's, never loaded when drawing.
    page: {
      "index.html": packed(path.join(kit, "build", "index.html")),
      "bundle.js": packed(path.join(kit, "build", "bundle.js")),
    },
    packages: { arm64: kitPackages(lock, "arm64"), x64: kitPackages(lock, "x64") },
  };
  const version = createHash("sha256").update(JSON.stringify(pack)).digest("hex").slice(0, 12);
  return { version, ...pack };
}

if (import.meta.filename === process.argv[1]) {
  const pack = kitPack();
  console.log(pack.version, `${String(Math.round(JSON.stringify(pack).length / 1024))} KB`);
}

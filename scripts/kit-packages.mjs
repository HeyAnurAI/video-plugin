/**
 * What the video maker needs from npm to draw on a Mac, read from the kit's
 * lock file: the renderer, what it depends on, and its native part for one
 * kind of processor. Each with where npm keeps it and the hash npm published,
 * so a Mac without npm can fetch and check the same files.
 */
import { readFileSync } from "node:fs";

/** What is drawn with; everything else in the kit's lock file only builds the scenes' page. */
const ROOTS = ["@remotion/renderer", "react", "react-dom"];

/** `[{ into, url, integrity }]` for `arch` ("arm64" or "x64"); `into` is its folder under the kit. */
export function kitPackages(lockFile, arch) {
  const all = JSON.parse(readFileSync(lockFile, "utf8")).packages;
  const native = `@remotion/compositor-darwin-${arch}`;
  const seen = new Map();
  /** Where npm put `name` as seen from the package at `from`: its own node_modules first, then up. */
  const find = (name, from) => {
    for (let at = from; ; at = at.slice(0, at.lastIndexOf("/node_modules/"))) {
      const key = `${at ? `${at}/` : ""}node_modules/${name}`;
      if (all[key]) return key;
      if (!at) return null;
    }
  };
  const walk = (key) => {
    if (seen.has(key)) return;
    const p = all[key];
    seen.set(key, p);
    for (const name of Object.keys({ ...p.dependencies, ...p.peerDependencies })) {
      const next = find(name, key);
      if (next) walk(next);
    }
  };
  for (const name of [...ROOTS, native]) {
    const key = find(name, "");
    if (!key) throw new Error(`${name} isn't in ${lockFile}: run npm install in kit/ first.`);
    walk(key);
  }
  return [...seen.entries()]
    .map(([into, p]) => ({ into, url: p.resolved, integrity: p.integrity }))
    .sort((a, b) => a.into.localeCompare(b.into));
}

if (import.meta.filename === process.argv[1])
  console.log(
    JSON.stringify(kitPackages(process.argv[2], process.argv[3] ?? process.arch), null, 1),
  );

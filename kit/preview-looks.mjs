/**
 * Previews looks while designing them: draws one still per scene of a showcase video
 * (showcase.json: every card kind, a picture, a phone, a window, a chart) in each named
 * look, and tiles them into one sheet per look.
 *   node preview-looks.mjs <outDir> <look> [<look> …]
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";

const [outDir, ...looks] = process.argv.slice(2);
const here = path.dirname(new URL(import.meta.url).pathname);
mkdirSync(outDir, { recursive: true });
const serveUrl = await bundle({
  entryPoint: path.join(here, "src", "index.ts"),
  outDir: path.join(outDir, "build"),
});
const show = JSON.parse(readFileSync(path.join(here, "showcase.json"), "utf8"));
for (const look of looks) {
  const inputProps = { ...show, script: { ...show.script, look } };
  const composition = await selectComposition({ serveUrl, id: "Doc", inputProps });
  const files = [];
  for (const [i, b] of show.timeline.beats.entries()) {
    const output = path.join(outDir, `${look}-${String(i + 1).padStart(2, "0")}.jpeg`);
    await renderStill({
      composition,
      serveUrl,
      inputProps,
      frame: Math.round((b.end - 0.15) * 30),
      output,
      imageFormat: "jpeg",
      jpegQuality: 82,
      scale: 1 / 3,
    });
    files.push(output);
  }
  const sheet = path.join(outDir, `${look}.jpeg`);
  execFileSync("ffmpeg", [
    "-v",
    "error",
    "-y",
    ...files.flatMap((f) => ["-i", f]),
    "-filter_complex",
    `concat=n=${files.length}:v=1:a=0,tile=4x4`,
    "-frames:v",
    "1",
    sheet,
  ]);
  console.log(`sheet ${sheet}`);
}
process.exit(0);

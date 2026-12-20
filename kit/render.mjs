/**
 * Draws one video. `node render.mjs <props.json> <out.mp4>`: the props are the
 * script, its timeline, and the narration's WAV path or null. Says how far it
 * is on stdout, one line at a time: `frames <drawn> <of>`, then `done`.
 * `node render.mjs --browser` fetches the browser it draws with, saying
 * `browser <percent>` as it comes. The scenes' page is already built, in
 * `build/` beside this file (bundle.mjs builds it; the plugin carries it).
 */
import { createServer } from "node:http";
import { createReadStream, readFileSync, statSync } from "node:fs";
import { availableParallelism } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ensureBrowser, renderMedia, selectComposition } from "@remotion/renderer";

const serveUrl = path.join(path.dirname(fileURLToPath(import.meta.url)), "build");

if (process.argv[2] === "--browser") {
  await ensureBrowser({
    onBrowserDownload: () => ({
      version: null,
      onProgress: ({ percent }) => {
        console.log(`browser ${String(Math.round(percent * 100))}`);
      },
    }),
  });
  console.log("done");
  process.exit(0);
}

const [propsFile, out] = process.argv.slice(2);
if (!propsFile || !out) {
  console.error("Usage: node render.mjs <props.json> <out.mp4>");
  process.exit(2);
}
const props = JSON.parse(readFileSync(propsFile, "utf8"));

// The narration is handed to the page from this computer only, for as long as the render runs.
let server = null;
if (props.audio) {
  const wav = props.audio;
  server = createServer((_req, res) => {
    res.writeHead(200, { "content-type": "audio/wav", "content-length": statSync(wav).size });
    createReadStream(wav).pipe(res);
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  props.audio = `http://127.0.0.1:${String(server.address().port)}/narration.wav`;
}

try {
  const composition = await selectComposition({ serveUrl, id: "Doc", inputProps: props });
  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    // Six tabs in ten cores drew fastest when timed: a little over half, never more than eight.
    concurrency: Math.min(8, Math.max(1, Math.round(availableParallelism() * 0.6))),
    outputLocation: out,
    inputProps: props,
    onProgress: ({ renderedFrames }) => {
      console.log(`frames ${String(renderedFrames)} ${String(composition.durationInFrames)}`);
    },
  });
  console.log("done");
} finally {
  server?.close();
}
process.exit(0);

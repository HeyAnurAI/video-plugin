/**
 * Builds the scenes' page into `build/`, from `src/`. Needs the kit's own
 * packages (`npm ci` here); a Mac that only draws never runs this.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";

const here = path.dirname(fileURLToPath(import.meta.url));
await bundle({ entryPoint: path.join(here, "src", "index.ts"), outDir: path.join(here, "build") });
process.exit(0);

/**
 * What the build adds for the Video plugin (@anur/plugin-tools): the video maker
 * it carries, its scenes and what to fetch to run them (scripts/kit-pack.mjs).
 */
import { kitPack } from "./scripts/kit-pack.mjs";

export default {
  define: () => {
    const pack = kitPack();
    console.log(`With video maker ${pack.version}`);
    return { __KIT_PACK__: JSON.stringify(pack) };
  },
};

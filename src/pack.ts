/**
 * The video maker as this plugin's file carries it: scripts/kit-pack.mjs puts
 * it in when the plugin is built. Run from source, as tests do, there is none.
 */
export type KitPackage = { into: string; url: string; integrity: string };
export type Pack = {
  /** Names this exact video maker, so a Mac knows when to set it up again. */
  version: string;
  /** The render script, gzipped, as base64. */
  render: string;
  /** The scenes' page, each file gzipped, as base64. */
  page: Record<string, string>;
  /** What to fetch from npm, by the Mac's kind of processor. */
  packages: Record<string, KitPackage[]>;
};

declare const __KIT_PACK__: Pack | undefined;
export const PACK: Pack | null = typeof __KIT_PACK__ === "undefined" ? null : __KIT_PACK__;

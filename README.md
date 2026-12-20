# Video plugin for Anur

Generates a short video that explains the page in front: its idea, its parts and how they fit, voiced by Anur.

Built against `@anur/plugin-api` (HeyAnurAI/plugin-api); Anur installs it from its signed feed.

- `src/`: the plugin. It asks the agent for a script, voices it, and hands it to the kit.
- `kit/`: the video maker (Remotion scenes and the script that draws them), its own npm package. Nothing of it ships with Anur: the plugin's file carries the scenes' page and the render script, and on a Mac the plugin fetches what runs them (the renderer from npm, each file checked against the hash npm published, and the renderer's browser) into its own folder, `<Anur's data>/plugins/video/kit`, about 500 MB. Anur removes that folder with the plugin. `npm ci` in `kit/` is only for building the page (`pnpm build` does it) and trying scenes (`npm run sample`).
- `pnpm test`: typecheck and tests
- `pnpm release`: tests, builds `dist/<id>-<version>.mjs` with the video maker packed in (`plugin.config.mjs`) and makes the GitHub release `v<version>` from a clean, pushed main ([plugin-tools](https://github.com/HeyAnurAI/plugin-tools))

To ship a release, name its version in HeyAnurAI/plugin-feed's `plugins.json` and run `pnpm release` there.
A change needs a new `version` in `manifest.json`: the feed keeps each version's file for good.

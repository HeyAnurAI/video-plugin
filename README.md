# Video plugin for Anur

Generates a short video that explains the page in front: its idea, its parts and how they fit, voiced by Anur.

Built against `@anur/plugin-api` (HeyAnurAI/plugin-api); Anur installs it from its signed feed.

- `src/`: the plugin. It asks the agent for a script, voices it, and hands it to the kit.
- `kit/`: the video maker (Remotion scenes), its own npm package. `node kit/install.mjs` puts it where the plugin looks, `~/Library/Application Support/Anur Desktop/video-kit`. A customer's Mac has no way to get it yet.
- `pnpm test`: typecheck and tests
- `pnpm release`: tests, builds `dist/<id>-<version>.mjs`, and makes the GitHub release `v<version>` from a clean, pushed main

To ship a release, name its version in Anur's `plugins/external.json`; Anur's next release signs and publishes it.
A change needs a new `version` in `manifest.json`: the feed keeps each version's file for good.

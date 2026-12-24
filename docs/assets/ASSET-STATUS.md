# Visual asset status

Status as of 2026-12-18. Honest inventory — no asset is claimed present that is
not.

| Asset | Status | Notes |
|---|---|---|
| `brand/logo.svg`, `brand/lockup-{light,dark}.svg` | ✅ present | Original SVG; render at any size. |
| `workflow.svg` (animated verification flow) | ✅ present, **works on GitHub** | SMIL animation, no JS; honours `prefers-reduced-motion`; readable static first frame; rich `aria-label`. This is the animated demo the README embeds. |
| `architecture.svg` | ✅ present | Trust-boundary diagram. |
| `demos/verify.svg` (terminal transcript, static) | ✅ present | Rendered from **genuine** CLI output (fail → fix → pass). Always displays. |
| `demos/verify.gif` (animated terminal) | ⚠️ **not generated on this host** | No terminal recorder is installed (asciinema / agg / vhs / ffmpeg all absent). The deterministic recipe is committed: `demo/record-demo.sh` (verified to produce the real transcript) and `demo/verify.tape` (vhs). Regenerate on a host with vhs. The animated `workflow.svg` + static `demos/verify.svg` + the README text transcript are the working fallbacks. |
| `social-preview.svg` | ✅ present | 1280×640 source. |
| `social-preview.png` (GitHub social card) | ✅ **generated** (1280×640) | Re-rendered from the current `social-preview.svg` (including the canonical tagline *"Make no mistakes! Forge the proof, run the Trials."*) via headless Chrome (`--headless=new --screenshot`). Shipped at `docs/assets/social-preview.png`; upload under Settings → Social preview. |

## Status of the two raster assets

- **social-preview.png**: re-rendered (1280×640) from the current
  `social-preview.svg` including the canonical tagline *"Make no mistakes! Forge
  the proof, run the Trials."* Ready to upload under Settings → Social preview.
- **demos/verify.gif**: still deferred — the host has no terminal recorder
  (asciinema / agg / vhs / ffmpeg all absent) and installing one would add an
  unapproved dependency. The animated `workflow.svg` + static `demos/verify.svg`
  + the README text transcript are the working fallbacks. Regenerate the GIF
  with the committed `demo/record-demo.sh` / `demo/verify.tape` on a host with
  vhs. Nothing is faked; neither asset affects the CLI or any verification
  result.

# GitHub repository metadata

Recommended settings for the repository.

## Repository name

Public name: **`runensteg-forge`** (parent brand: Runensteg, runensteg.app).
All in-repo URLs use this slug.

## About description (≤ 350 chars)

> Make no mistakes! Forge the proof, run the Trials. Runensteg Forge —
> independent, evidence-based verification for AI coding agents. A
> zero-dependency, no-LLM CLI (agent-verify) that re-runs your acceptance
> checks on rules the agent can't change, plus engineering skills and
> gates. Build with any agent. Verify independently. Ship with evidence.

## Website

`https://runensteg.app` (parent brand) once live; otherwise the repository
itself.

## Topics (repository tags)

```
ai-agents, agentic-ai, verification, acceptance-testing, ci, cli,
developer-tools, code-quality, test-automation, nodejs, zero-dependency,
llm-tooling, regression-testing, software-supply-chain, agent-evaluation
```

## Social preview image

Upload `docs/assets/social-preview.svg` rendered to a 1280×640 PNG/JPG under
**Settings → General → Social preview**. GitHub does not accept SVG for the
social card, so render it first, e.g.:

```bash
# any SVG->PNG renderer, e.g. resvg, rsvg-convert, or a headless browser
rsvg-convert -w 1280 -h 640 docs/assets/social-preview.svg -o social-preview.png
```

## Branding assets in-repo

- Logo: `docs/assets/brand/logo.svg`
- Wordmark lockups: `docs/assets/brand/lockup-light.svg`, `lockup-dark.svg`
- Animated workflow: `docs/assets/workflow.svg`
- Architecture: `docs/assets/architecture.svg`
- Terminal transcript (static): `docs/assets/demos/verify.svg`
- GIF regeneration: `docs/assets/demo/record-demo.sh`, `docs/assets/demo/verify.tape`

Palette: blue `#2f6fed` (verifier/authority), orange `#f08a24` (delivered
result), green `#1f9d55` (PASS), amber `#f0a24b` (FAIL). Every status also
carries a word and a symbol, never color alone.

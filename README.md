# How LLMs Build on Each Other — 3D Architectural Lineage

An interactive 3D browser visualization tracing how U.S. and Chinese AI organizations built on each other's large language model innovations from **2021 to 2026**, inspired by Sebastian Raschka's infographic ([llm-gallery.com](https://llm-gallery.com)).

## What's Inside

- **32 Chronological Milestones (2021–2026)** arranged along a two-terrace 3D canyon separating U.S. organizations (cobalt) and Chinese organizations (crimson).
- **3D Transformer Architecture Stacks**: Every model is rendered as a modular neural architecture rack with a `TOKEN EMBEDDING` baseplate, vertical residual skip-connection rails (`⊕`), printed ML schematic faceplates, and distinct 3D layer geometry for each technique:
  - **Attention & Memory**: Grouped-Query Attention (`GQA`), Multi-Head Latent Attention (`MLA`), DeepSeek & MiniMax Sparse Attention (`DSA`), Sliding Windows + Learned Attention Sinks, Attention Output Gates
  - **Linear & State-Space Layers**: Mamba-2 (`SSD`), Gated DeltaNet, Kimi Delta Attention (`KDA`)
  - **Mixture-of-Experts & Routing**: Fine-Grained MoE (`Shared + Routed` expert blades), `LatentMoE`, Expert Routing Bias, Quantile Balancing
  - **Residuals, Position & Output Heads**: Rotary Embeddings (`RoPE`), Block Attention Residuals (`Block AttnRes`), Multi-Token Prediction (`MTP`)
- **Live Technique Incorporation Animation**: Directed 3D conduits connect source innovations straight into the exact target layer bay of downstream models, gliding adopted modules into place during chronological playback or on-demand via **Replay Assembly**.
- **6 Flagship Scale Profiles**: Inspect total vs. active parameter footprints and layer breakdowns for **DeepSeek-V3.2** (671B / 37B), **Trinity Large** (400B / 13B), **Nemotron 3 Super** (120B / 12B), **Kimi K3** (2.8T / 104B), **Muse Spark Open** (816B / 42B), and **MiniMax M3.1-Flash** (428B / 23B).

## Interactive Controls

| Control | Action |
| --- | --- |
| **Orbit / Pan / Zoom** | Drag to rotate, right-drag to pan, scroll to zoom |
| **Click any 3D Model or Label** | Focus camera, isolate its full upstream/downstream lineage, and inspect its 3D architecture stack |
| **Play Story / Scrubber / Year Jumps** | Animate the 2021 → 2026 timeline at `0.5x`, `1x`, or `2x` speed |
| **Camera Presets** | Switch between `Overview`, `Bridge`, `Top Map`, and `Follow` |
| **Filters** | Filter by `All`, `Cross-Border`, `6 Flagships`, `U.S.`, or `China` |
| **Explode** | Expand all 3D architecture racks vertically to inspect individual layers |
| **Replay Assembly** | Rewatch adopted techniques travel along incoming conduits and dock into the inspected model |
| **Hide Controls** | Collapse the bottom dock for an unobstructed view |

## Tech Stack

- **Three.js** — Procedural 3D architecture racks, PBR lighting, instanced conduit photons, and dynamic canvas schematic faceplates
- **React 19 + TypeScript** — Interactive HUD, timeline controls, and model architecture inspector
- **Tailwind CSS v4** — Responsive layout and styling
- **Vite** — Fast dev server and static production builds

## Local Development

```bash
npm install --legacy-peer-deps
npm run dev
```

Open `http://localhost:3000` in your browser.

### Scripts

```bash
npm run build   # Build static production bundle into dist/
npm run preview # Preview the production build locally
npm run lint    # Type-check with TypeScript
```

## GitHub Pages Deployment

This repository includes `.github/workflows/deploy.yml` configured for static GitHub Pages hosting:

1. Push to the `main` branch.
2. In your repository's **Settings → Pages**, set **Source** to **GitHub Actions**.
3. GitHub Actions automatically builds `dist/` and publishes the live site.

## Attribution

Lineage data and architecture comparisons are adapted from Sebastian Raschka's *"How LLMs build on each other"* ([llm-gallery.com](https://llm-gallery.com)).

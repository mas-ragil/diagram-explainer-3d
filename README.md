# diagram-explainer-3d

Lightweight 3D explainer scenes for educational videos — built so a lay viewer can recognize *what object is being explained* before the mechanism detail starts.

Born from producing [The Diagram Room](https://www.youtube.com/@TheDiagramRoom), a visual-explainer YouTube channel. The rule that shaped this tool: **a component explanation must contain a 3D element**. Blueprint 2D/2.5D diagrams are great for mechanisms, but a first-time viewer needs a recognizable 3D object to anchor on.

## What's here

- `examples/synchronizer-render.cjs` — a manual-transmission synchronizer (hub, sleeve, blocker rings, gear cone) as an exploded 3D scene, rendered frame-by-frame to raw RGB24 on stdout. Pipe it to ffmpeg to get a video:

  ```bash
  npm install
  node examples/synchronizer-render.cjs | ffmpeg -f rawvideo -pix_fmt rgb24 -s 1280x720 -r 24 -i - -c:v libx264 -pix_fmt yuv420p synchronizer.mp4
  ```

  1280×720, 24 fps, 10 s. On a small VM this renders in ~18 s with ~300 MB peak RAM — no GPU, no Blender required.

## Why a software rasterizer?

The scene graph, geometry, and camera math come from [Three.js](https://threejs.org). Frames are rasterized by a small built-in software renderer (painter's algorithm over projected triangles) so the pipeline works headless anywhere Node runs — CI, a cheap VPS, a container without WebGL. If you have a GPU/browser, the same scene code ports directly to `THREE.WebGLRenderer`.

## Design principles

- **Recognition first**: open on the 3D object, explode it, label parts in sync with narration.
- **Calm pacing**: macro-holds of 7–12 s with 2–3 s micro-beats; labels revealed step by step, never all at once.
- **Honest diagrams**: illustrative scenes are labelled as diagrams, not footage; mechanism claims are verified before publishing.

## Roadmap

- [ ] Extract the software rasterizer into `src/` with a small scene API
- [ ] Label overlay helper (collision-checked, subtitle-safe zones)
- [ ] More example scenes: jet engine fan/compressor, differential gear
- [ ] Timing-table input so label reveals sync to voiceover timestamps

## License

MIT — see [LICENSE](LICENSE).

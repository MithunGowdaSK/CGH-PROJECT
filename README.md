# MagnetoSphere Lab

A real-time, interactive Three.js illustration of solar wind flowing around Earth’s magnetosphere. The opening view looks across the Sun–Earth line. Follow a gold particle toward the dayside nose, then change to the magnetic field view to see the two blue tail lobes.

## Run locally

Use Node.js 22.12 or newer. From the extracted project directory, run:

```bash
npm ci
npm run dev
```

Open the local URL printed by Vite. To make and serve a production build:

```bash
npm run build
npm run preview
```

The production download includes a prebuilt `dist/` directory, which any static HTTP server can serve. The Field guide contains a link to the complete project. Run `npm test` for the model and geometry checks.

## Controls

| Action | Input |
| --- | --- |
| Orbit | Drag with the left mouse button or one finger |
| Zoom | Mouse wheel, trackpad pinch, or two-finger pinch |
| Keyboard camera | Focus the viewport. Use arrow keys to orbit and + or − to zoom |
| Pause or play | Playback button or Space with the viewport focused |
| Playback speed | Select 0.5×, 1×, 2× or 4× |
| Reset the camera | Reset view or R with the viewport focused |
| Expand the viewport | Expand button. Press Escape to exit |
| Isolate a layer | Choose Composite view, Magnetic field or Solar wind |

Camera movement and layer selection remain available while the simulation clock is paused.

## Project files

Paths are relative to the `magnetosphere-lab/` directory in the ZIP.

| Location | Contents |
| --- | --- |
| `index.html` | Dashboard, accessible controls, scene overlay, field guide and icon definitions |
| `src/main.js` | Initialization, resize handling and the animation loop |
| `src/style.css` | Typography, layout, controls, responsive sizing and focus states |
| `src/model/simulation.js` | Clock, reproducible random source and telemetry model |
| `src/scene/world.js` | WebGL renderer, renderer selection, scene composition and layer visibility |
| `src/scene/geometry.js` | Shared body positions, dipole mapping and magnetopause profile |
| `src/scene/camera.js` | Three.js OrbitControls, keyboard controls, responsive framing and smooth reset |
| `src/scene/celestial.js` | Textured Sun, corona, prominences, Earth shading, atmosphere and cloud shell |
| `src/scene/magnetopause.js` | Layered boundary meshes, density texture and meridian traces |
| `src/scene/field-lines.js` | Closed dipole curves and open high-latitude tail lobes |
| `src/scene/solar-wind.js` | Wind deflection, arc-length tables, particle heads and trails |
| `src/scene/ribbons.js` | Batched screen-space line geometry and glow shaders |
| `src/scene/space.js` | Deep-space background shader and deterministic starfield |
| `src/scene/vector-world.js` | Three.js SVGRenderer path for systems without WebGL 2 |
| `src/scene/software-globes.js` | Camera-relative spherical texture sampling for the SVG renderer |
| `src/ui/annotations.js` | Projected object labels and orientation axes |
| `src/ui/dashboard.js` | Playback, modes, reference dialog, live readouts and sparklines |
| `public/textures/earth-blue-marble.jpg` | NASA WorldWind 2048 × 1024 global surface map |
| `public/textures/earth-clouds-opacity.webp` | 1024 × 512 grayscale cloud opacity map |
| `public/textures/sun.jpg` | 2048 × 1024 equirectangular solar surface |
| `public/textures/plasma-density.webp` | Procedural optical density through the magnetopause and tail lobes |
| `public/textures/solar-corona.webp` | Procedural solar corona for the vector renderer |
| `public/mark.svg` | Application mark and favicon |
| `public/fonts/geist-latin.woff`, `public/fonts/ibm-plex-mono-latin.woff` | Local fonts |
| `public/fonts/Geist-OFL.txt`, `public/fonts/IBM-Plex-Mono-OFL.txt` | Font licenses |
| `public/licenses/three.txt` | Three.js license for the compiled distribution |
| `test/model.test.js` | Clock, pressure, geometry, flow and repeatability tests |
| `scripts/project-download.js` | Vite integration for the portable ZIP |
| `vite.config.js` | Build targets, chunking and the project download |
| `package.json`, `package-lock.json` | Scripts and exact dependency versions |
| `.gitignore` | Local dependency and build exclusions |
| `dist/` | Compiled static application in a production export |

## Scientific model

The Sun is at negative X. Earth’s dayside faces toward it. The analytic magnetopause has a rounded nose and opens into a long nightside tail. Wind streamlines use the same boundary function and a minimum clearance. Tracers follow arc-length lookup tables.

The near-Earth field uses the dipole relation `r = L sin²(θ)` with θ measured from the magnetic pole. A smooth distortion compresses the dayside and stretches the nightside. Separate high-latitude curves form the two extended lobes. The display samples representative field lines.

At the opening frame the model uses 428 km/s upstream wind speed, 5.4 nT upstream interplanetary field strength and a dayside magnetopause distance of 10.2 Earth radii. For density `n` and speed `v`, relative dynamic pressure is `(n/5)(v/428)²`. Standoff varies as `10.2 × pressureRatio^(−1/6)`. The small input variations are deterministic. Each sparkline includes approximately 87 simulated seconds of the same model history. Blue magnetic lines indicate Earth’s field geometry. The nT readout is the upstream field magnitude.

This is an illustrative model. It uses independent display scales for the bodies, distances, tail length and animation. It does not ingest spacecraft data or solve magnetohydrodynamic equations. In both renderers, a shared Three.js camera and clock control the simulation. WebGL 2 uses custom shaders and meshes. The compatibility renderer projects the same streamlines through Three.js SVGRenderer and samples the same spherical maps.

## Scientific references and asset credits

- [NASA Earth Observatory, Blue Marble: Next Generation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/). Produced by Reto Stöckli, NASA Earth Observatory. The May 2004 map with topography and bathymetry is distributed by [NASA WorldWind](https://worldwind.arc.nasa.gov/autodocs/WebWorldWind/layer_BMNGOneImageLayer.js.html).
- [Solar System Scope / INOVE textures](https://www.solarsystemscope.com/textures/). Sun and Earth Clouds are licensed under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). The cloud texture was converted to grayscale, resized and recompressed. The Sun map uses animated color grading in the renderer.
- [NASA Science, Magnetospheres](https://science.nasa.gov/heliophysics/focus-areas/magnetosphere-ionosphere/) and [USGS, Introduction to Geomagnetism](https://www.usgs.gov/programs/geomagnetism/introduction-geomagnetism) describe solar-wind compression and the magnetotail.
- Geist and IBM Plex Mono are distributed under the SIL Open Font License. Latin subsets are bundled with their full licenses.
- Three.js and its bundled addons use their respective licenses in the installed `three` package.

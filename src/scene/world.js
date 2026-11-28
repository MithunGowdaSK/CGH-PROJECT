import { Group, Scene, WebGLRenderer } from 'three';
import { createBodies } from './celestial.js';
import { createMagnetopause } from './magnetopause.js';
import { createFieldLines } from './field-lines.js';
import { createSolarWind } from './solar-wind.js';
import { createSpace } from './space.js';
import { EARTH } from './geometry.js';

export async function createWorld(host) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', {
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  if (!context) {
    const { createVectorWorld } = await import('./vector-world.js');
    return createVectorWorld(host);
  }
  const rendering = new WebGLRenderer({ canvas, context, antialias: true, alpha: false });
  rendering.setClearColor(0x050912);
  rendering.domElement.setAttribute('aria-hidden', 'true');
  const scene = new Scene();
  const space = createSpace(),
    field = createFieldLines(),
    wind = createSolarWind();
  const [bodies, boundary] = await Promise.all([createBodies(rendering), createMagnetopause()]);
  const geospace = new Group();
  geospace.position.copy(EARTH);
  geospace.add(boundary.object, field.object, wind.object);
  scene.add(space.object, geospace, bodies.object);
  host.append(rendering.domElement);
  let lastTime = NaN,
    lastScale = 1;
  return {
    setMode(mode) {
      field.object.visible = mode !== 'wind';
      wind.object.visible = mode !== 'field';
    },
    resize(w, h) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3000000 / (w * h)));
      rendering.setPixelRatio(dpr);
      rendering.setSize(w, h, false);
      for (const part of [bodies, space, field, boundary, wind]) part.resize(w, h, dpr);
    },
    draw(time, travel, reading, camera) {
      bodies.update(time, camera);
      boundary.update(time, camera);
      if (time !== lastTime) {
        wind.update(travel);
        lastScale = reading.distance / 10.2;
        geospace.scale.set(lastScale, 1, 1);
        lastTime = time;
      }
      rendering.render(scene, camera);
      return lastScale;
    },
  };
}

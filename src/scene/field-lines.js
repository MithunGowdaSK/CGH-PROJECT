import { CatmullRomCurve3, Vector3 } from 'three';
import { EARTH_RADIUS, TAU, dipolePoint, smooth } from './geometry.js';
import { createRibbons } from './ribbons.js';

export function fieldCurves() {
  const curves = [];
  // Each closed dipole trace begins and ends on Earth's surface.
  for (const [index, L] of [1.23, 1.78, 2.42, 3.02, 3.72].entries()) {
    const foot = Math.asin(Math.sqrt(EARTH_RADIUS / L));
    for (let j = 0; j < 12; j++) {
      const az = (TAU * (j + 0.33 + index * 0.035)) / 12;
      const points = Array.from({ length: 87 }, (_, k) =>
        dipolePoint(foot + ((Math.PI - foot * 2) * k) / 86, az, L)
      );
      const side = Math.abs(Math.cos(az));
      curves.push({
        points,
        color: [0.27 + 0.09 * (index % 2), 0.66 + 0.14 * side, 1],
        width: 0.8 + 0.22 * side,
        opacity: (0.17 + 0.55 * side ** 2) * (1 - index * 0.035),
      });
    }
  }
  // High-latitude field lines bend into two lobes that share the magnetopause's tail direction.
  for (const pole of [-1, 1]) {
    for (let i = 0; i < 22; i++) {
      const a = (TAU * i) / 22;
      const cross = Math.cos(a),
        depth = Math.sin(a);
      const y = (v) => v * pole;
      const path = new CatmullRomCurve3(
        [
          new Vector3(-0.1 + 0.28 * cross, y(0.68), 0.23 * depth),
          new Vector3(-0.2 + 0.53 * cross, y(1.12), 0.49 * depth),
          new Vector3(-0.02 + 0.88 * cross, y(1.68 + 0.1 * cross), 0.88 * depth),
          new Vector3(1.46 + 0.7 * cross, y(2.05 + 0.42 * cross), 1.19 * depth),
          new Vector3(4.6, y(1.65 + 0.64 * cross) + 0.14, 1.3 * depth),
          new Vector3(8.15, y(1.26 + 0.61 * cross) + 0.31, 1.24 * depth),
          new Vector3(12.35, y(1.04 + 0.56 * cross) + 0.46, 1.16 * depth),
        ],
        false,
        'centripetal'
      );
      curves.push({
        points: path.getSpacedPoints(95),
        color: [0.27 + 0.1 * (i % 3 === 0), 0.65 + 0.12 * Math.abs(cross), 1],
        width: 0.82 + 0.23 * Math.abs(cross),
        opacity: 0.22 + 0.41 * Math.abs(cross) ** 3,
        fade: (t) => (0.55 + 0.45 * smooth(0, 0.08, t)) * (1 - smooth(0.66, 1, t)),
      });
    }
  }
  return curves;
}

export function createFieldLines() {
  const curves = fieldCurves();
  const mesh = createRibbons(curves, 0.15);
  mesh.object.renderOrder = 3;
  return { ...mesh, curves };
}

import { Vector3 } from 'three';

export const SUN = new Vector3(-9.1, -0.22, 0.12);
export const EARTH = new Vector3(2.05, 0, 0);
export const SUN_RADIUS = 1.68;
export const EARTH_RADIUS = 0.77;
export const NOSE = 3.06;
export const TAIL = 12.3;
export const TAU = Math.PI * 2;
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const smooth = (min, max, x) => {
  const t = clamp((x - min) / (max - min), 0, 1);
  return t * t * (3 - 2 * t);
};

export function radiusAt(x) {
  const dx = Math.max(0, x + NOSE);
  const growth = Math.sqrt(1 - Math.exp(-0.69 * dx));
  return 2.85 * growth * (1 - 0.22 * smooth(1.0, TAIL + 1, x));
}

export function tailCenter(x) {
  return 0.47 * smooth(-1, TAIL + 1, x);
}

// The same cross-section governs the translucent boundary, its meridians and wind deflection.
export function surfacePoint(x, angle, scale = 1) {
  const radius = radiusAt(x) * scale;
  return new Vector3(x, tailCenter(x) + radius * Math.cos(angle), radius * 0.89 * Math.sin(angle));
}

export function dipolePoint(theta, longitude, L) {
  const r = L * Math.sin(theta) ** 2;
  const horizontal = r * Math.sin(theta);
  const x = horizontal * Math.cos(longitude);
  const y = r * Math.cos(theta);
  const free = smooth(EARTH_RADIUS, 2.0, r);
  const shaped = x < 0 ? -2.79 * Math.tanh(-x / 2.79) : x * (1 + 0.78 * free);
  return new Vector3(
    x + (shaped - x) * free,
    y * (1 + 0.17 * free),
    horizontal * Math.sin(longitude) * (1 - 0.24 * free)
  );
}

import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, smooth, TAU } from './geometry.js';

const ns = 'http://www.w3.org/2000/svg';
const light = new Vector3(-1, 0.23, 0.65).normalize();

// The vector renderer uses a small spherical texture sampler for its two illuminated billboards.
// Normals and the viewing basis come from the same Three.js camera as the field geometry.
async function readTexture(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = Math.min(1536, image.naturalWidth);
  canvas.height = canvas.width / 2;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return {
    w: canvas.width,
    h: canvas.height,
    data: ctx.getImageData(0, 0, canvas.width, canvas.height).data,
  };
}
function sampleIndex(u, v, map) {
  return (
    (Math.min(map.h - 1, Math.floor(v * map.h)) * map.w + Math.floor((u - Math.floor(u)) * map.w)) *
    4
  );
}
function createGlobe(kind, map, cloud) {
  const isEarth = kind === 'earth';
  const image = document.createElementNS(ns, 'image'),
    canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const normalBasis = new Matrix4(),
    body = new Quaternion(),
    rot = new Euler(),
    base = new Quaternion().setFromEuler(new Euler(0.09, 0, -0.115));
  const localLight = new Vector3(),
    lastView = new Quaternion(0, 0, 0, 0);
  let previous = -Infinity,
    resolution = 0,
    pixels = null,
    normals = null;
  function allocate(n) {
    canvas.width = n;
    canvas.height = n;
    pixels = ctx.createImageData(n, n);
    normals = new Float32Array(n * n * 3);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const x = (2 * (i + 0.5)) / n - 1,
          y = 1 - (2 * (j + 0.5)) / n,
          offset = (j * n + i) * 3,
          r2 = x * x + y * y;
        normals[offset] = x;
        normals[offset + 1] = y;
        normals[offset + 2] = r2 < 1 ? Math.sqrt(1 - r2) : -1;
      }
    resolution = n;
  }
  function render(time, camera, diameter) {
    const n = clamp(Math.ceil(diameter / 32) * 32, 96, isEarth ? 384 : 512);
    const moved = 1 - Math.abs(lastView.dot(camera.quaternion)) > 0.000035;
    const interval = isEarth ? 0.32 : 0.46;
    if (n === resolution && !moved && Math.abs(time - previous) < interval) return;
    if (resolution !== n) allocate(n);
    const rotation = isEarth ? -1.87 + time * 0.009 : 0.52 + time * 0.006;
    body.setFromEuler(rot.set(0, rotation, 0));
    if (isEarth) body.premultiply(base);
    body.invert().multiply(camera.quaternion);
    normalBasis.makeRotationFromQuaternion(body);
    const m = normalBasis.elements;
    localLight.copy(light).applyQuaternion(camera.quaternion.clone().invert());
    const out = pixels.data;
    for (let k = 0; k < n * n; k++) {
      const j = k * 3,
        index = k * 4,
        x = normals[j],
        y = normals[j + 1],
        z = normals[j + 2];
      if (z < 0) continue;
      const nx = m[0] * x + m[4] * y + m[8] * z,
        ny = m[1] * x + m[5] * y + m[9] * z,
        nz = m[2] * x + m[6] * y + m[10] * z;
      const u = Math.atan2(nz, -nx) / TAU,
        v = Math.acos(clamp(ny, -1, 1)) / Math.PI;
      const at = sampleIndex(u, v, map),
        tex = map.data;
      let r, g, b;
      if (isEarth) {
        r = tex[at] / 255;
        g = tex[at + 1] / 255;
        b = tex[at + 2] / 255;
        const water = smooth(0.015, 0.19, b - r) * (1 - smooth(0.24, 0.5, r)) * 0.8;
        r = r ** 0.69 * (1 - water * 0.49) + 0.042 * water;
        g = g ** 0.69 * (1 - water * 0.49) + 0.29 * water;
        b = b ** 0.69 * (1 - water * 0.49) + 0.57 * water;
        const shade = smooth(-0.28, 0.85, x * localLight.x + y * localLight.y + z * localLight.z);
        const brightness = 0.16 + shade * 0.98;
        const rim = (1 - z) ** 3.5 * (0.19 + 0.78 * shade);
        r = r * brightness + 0.009 * (1 - shade) + 0.15 * rim;
        g = g * brightness + 0.021 * (1 - shade) + 0.51 * rim;
        b = b * brightness + 0.048 * (1 - shade) + 0.88 * rim;
        const c = cloud.data[sampleIndex(u + time * 0.00029, v, cloud)] / 255;
        const a = smooth(0.14, 0.88, c) * (0.16 + 0.62 * shade);
        r += (0.28 + 0.66 * shade - r) * a;
        g += (0.38 + 0.59 * shade - g) * a;
        b += (0.53 + 0.47 * shade - b) * a;
      } else {
        const micro = map.data[sampleIndex(u * 2.1, v * 0.93, map) + 1] / 255;
        const heat = smooth(0.12, 0.93, (0.86 * tex[at + 1]) / 255 + 0.14 * micro);
        const shade = 0.87 + 0.13 * z ** 0.35,
          rim = (1 - z) ** 4;
        r = (0.9 + 0.1 * heat) * shade + 0.3 * rim;
        g = (0.28 + 0.66 * heat) * shade + 0.14 * rim;
        b = (0.028 + 0.522 * heat) * shade + 0.036 * rim;
      }
      out[index] = 255 * r;
      out[index + 1] = 255 * g;
      out[index + 2] = 255 * b;
      out[index + 3] = 255 * clamp(((1 - Math.sqrt(x * x + y * y)) * n) / 2 + 0.49, 0, 1);
    }
    ctx.putImageData(pixels, 0, 0);
    image.setAttribute('href', canvas.toDataURL('image/png'));
    previous = time;
    lastView.copy(camera.quaternion);
  }
  return { image, render };
}
export async function createSoftwareGlobes() {
  const base = import.meta.env.BASE_URL + 'textures/';
  const [earth, cloud, sun] = await Promise.all(
    ['earth-blue-marble.jpg', 'earth-clouds-opacity.webp', 'sun.jpg'].map((f) =>
      readTexture(base + f)
    )
  );
  return { earth: createGlobe('earth', earth, cloud), sun: createGlobe('sun', sun) };
}

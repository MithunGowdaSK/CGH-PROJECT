import {
  AdditiveBlending,
  BufferGeometry,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three';
import { seededRandom } from '../model/simulation.js';
import { EARTH, NOSE, SUN, SUN_RADIUS, TAU, radiusAt, smooth, tailCenter } from './geometry.js';
import { createRibbons } from './ribbons.js';

const GOLD = [1, 0.6, 0.22];
export function windCurves() {
  const random = seededRandom(0x541ee);
  const curves = [];
  for (let i = 0; i < 88; i++) {
    const side = i % 2 === 0 ? 0 : Math.PI;
    const angle = side + (random() - 0.5) * (i % 5 === 0 ? 3.04 : 2.48);
    const seed = random() * TAU;
    const impact = 0.22 + random() ** 1.15 * 1.92;
    const skirt = 1.035 + random() * 0.1;
    const end = 4.8 + random() * 7.7;
    const angleStart = angle + (random() - 0.5) * 0.95;
    const startR = 0.38 + random() * 1.19;
    const startX = SUN.x - EARTH.x + Math.sqrt(SUN_RADIUS ** 2 - startR ** 2) * 0.88;
    const points = Array.from({ length: 123 }, (_, j) => {
      const t = j / 122,
        x = startX + (end - startX) * t;
      const incoming = smooth(startX, -NOSE - 1.6, x);
      const boundaryDistance = Math.log1p(Math.exp(1.75 * (x + NOSE + 0.79))) / 1.75;
      const boundaryRadius = radiusAt(boundaryDistance - NOSE) * skirt;
      const flowR = startR + (impact - startR) * incoming;
      const freeRadius = Math.hypot(flowR, boundaryRadius) + 0.08 * Math.sin(x * 1.21 + seed);
      const clearance = 1.027 * radiusAt(x) + 0.018;
      const radius = (freeRadius + clearance + Math.hypot(freeRadius - clearance, 0.032)) / 2;
      const phi =
        angleStart + (angle - angleStart) * incoming + 0.1 * Math.sin(t * 7 + seed) + 0.06 * t;
      const center = SUN.y * (1 - incoming) + tailCenter(x);
      return new Vector3(x, center + radius * Math.cos(phi), 0.89 * radius * Math.sin(phi));
    });
    curves.push({
      points,
      color: [1, 0.55 + random() * 0.23, 0.19 + random() * 0.18],
      opacity: 0.15 + random() ** 1.8 * 0.45,
      width: 0.57 + random() * 0.48,
      fade: (t) => (0.62 + 0.38 * smooth(0, 0.055, t)) * (1 - smooth(0.3, 1, t)),
    });
  }
  return curves;
}

const pointVert = `
  uniform float uPixelRatio;
  attribute float aSize; attribute float aLight; varying float vLight;
  void main(){vLight=aLight; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=aSize*uPixelRatio;}`;
const pointFrag = `
  varying float vLight;
  void main(){float d=length(gl_PointCoord-.5)*2.; float a=exp(-4.5*d*d)*(1.-smoothstep(.78,1.,d));
  gl_FragColor=vec4(1.,.73,.32,vLight*a);}`;

export function resampleWindPaths(curves) {
  return curves.map((curve) => {
    let length = 0;
    const table = new Float32Array(curve.points.length);
    for (let i = 1; i < table.length; i++) {
      length += curve.points[i].distanceTo(curve.points[i - 1]);
      table[i] = length;
    }
    // Uniform arc-length lookup gives the tracers a stable speed through tight bends.
    const samples = [];
    let seg = 0;
    for (let j = 0; j <= 160; j++) {
      const distance = (length * j) / 160;
      while (seg < table.length - 2 && table[seg + 1] < distance) seg++;
      const ratio = (distance - table[seg]) / (table[seg + 1] - table[seg]);
      samples.push(curve.points[seg].clone().lerp(curve.points[seg + 1], ratio));
    }
    return { samples, length };
  });
}

export function createSolarWind() {
  const group = new Group();
  const curves = windCurves();
  const paths = resampleWindPaths(curves);
  const ribbons = createRibbons(curves, 0.16);
  group.add(ribbons.object);
  const count = 1850,
    random = seededRandom(93201);
  const positions = new Float32Array(count * 3),
    ends = new Float32Array(count * 6);
  const colors = new Float32Array(count * 6);
  const sizes = [],
    initial = [],
    speeds = [],
    lengths = [],
    brightness = [];
  const pointsGeometry = new BufferGeometry(),
    tails = new BufferGeometry();
  const positionAttr = new Float32BufferAttribute(positions, 3).setUsage(DynamicDrawUsage);
  const endAttr = new Float32BufferAttribute(ends, 3).setUsage(DynamicDrawUsage);
  const colorAttr = new Float32BufferAttribute(colors, 3).setUsage(DynamicDrawUsage);
  const lightAttr = new Float32BufferAttribute(new Float32Array(count), 1).setUsage(
    DynamicDrawUsage
  );
  for (let i = 0; i < count; i++) {
    initial.push(random());
    speeds.push(0.65 + random() * 0.62);
    lengths.push(0.045 + random() ** 2 * 0.13);
    brightness.push(0.22 + random() ** 1.6 * 0.66);
    sizes.push(1.0 + random() ** 2 * 2.1);
  }
  pointsGeometry.setAttribute('position', positionAttr);
  pointsGeometry.setAttribute('aSize', new Float32BufferAttribute(sizes, 1));
  pointsGeometry.setAttribute('aLight', lightAttr);
  tails.setAttribute('position', endAttr);
  tails.setAttribute('color', colorAttr);
  const particleMat = new ShaderMaterial({
    uniforms: { uPixelRatio: { value: 1 } },
    vertexShader: pointVert,
    fragmentShader: pointFrag,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const points = new Points(pointsGeometry, particleMat);
  const trails = new LineSegments(
    tails,
    new LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.93,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    })
  );
  points.frustumCulled = false;
  trails.frustumCulled = false;
  group.add(trails, points);
  const head = new Vector3(),
    tail = new Vector3();
  function sample(path, t, out) {
    const f = Math.max(0, Math.min(1, t)) * 160,
      i = Math.min(159, Math.floor(f));
    return out.copy(path.samples[i]).lerp(path.samples[i + 1], f - i);
  }
  function update(travel) {
    for (let i = 0; i < count; i++) {
      const path = paths[i % paths.length];
      const t = (initial[i] + (travel * speeds[i]) / path.length) % 1;
      sample(path, t, head);
      sample(path, t - lengths[i] / path.length, tail);
      positionAttr.setXYZ(i, head.x, head.y, head.z);
      endAttr.setXYZ(i * 2, tail.x, tail.y, tail.z);
      endAttr.setXYZ(i * 2 + 1, head.x, head.y, head.z);
      const lit = brightness[i] * smooth(0, 0.018, t) * (1 - smooth(0.33, 1, t));
      colorAttr.setXYZ(i * 2, 0.015 * lit, 0.007 * lit, 0.002 * lit);
      colorAttr.setXYZ(i * 2 + 1, GOLD[0] * lit, GOLD[1] * lit, GOLD[2] * lit);
      lightAttr.setX(i, lit);
    }
    positionAttr.needsUpdate = true;
    endAttr.needsUpdate = true;
    colorAttr.needsUpdate = true;
    lightAttr.needsUpdate = true;
  }
  update(0);
  return {
    object: group,
    curves,
    paths,
    update,
    resize(w, h, dpr) {
      ribbons.resize(w, h);
      particleMat.uniforms.uPixelRatio.value = dpr;
    },
  };
}

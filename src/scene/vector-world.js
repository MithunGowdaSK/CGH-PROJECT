import { Matrix4, Scene, Vector3 } from 'three';
import { SVGObject, SVGRenderer } from 'three/addons/renderers/SVGRenderer.js';
import { seededRandom } from '../model/simulation.js';
import { EARTH, EARTH_RADIUS, NOSE, SUN, SUN_RADIUS, TAU, smooth } from './geometry.js';
import { fieldCurves } from './field-lines.js';
import { boundaryCurves } from './magnetopause.js';
import { resampleWindPaths, windCurves } from './solar-wind.js';
import { createSoftwareGlobes } from './software-globes.js';

const ns = 'http://www.w3.org/2000/svg',
  base = import.meta.env.BASE_URL + 'textures/';
function node(tag, attrs = {}, parent) {
  const el = document.createElementNS(ns, tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, String(value));
  if (parent) parent.append(el);
  return el;
}
function pathData(points, project, step = 2) {
  let d = '';
  for (let i = 0; i < points.length; i += step) {
    const p = project(points[i]);
    d += (i ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1);
  }
  const last = project(points.at(-1));
  return d + 'L' + last.x.toFixed(1) + ' ' + last.y.toFixed(1);
}
function setImage(el, x, y, r) {
  el.setAttribute('x', x - r);
  el.setAttribute('y', y - r);
  el.setAttribute('width', r * 2);
  el.setAttribute('height', r * 2);
}
function stops(gradient, items) {
  for (const [offset, color, opacity] of items)
    node('stop', { offset, 'stop-color': color, 'stop-opacity': opacity }, gradient);
}
function definitions() {
  const defs = node('defs');
  const wind = node('linearGradient', { id: 'v-wind', gradientUnits: 'userSpaceOnUse' }, defs);
  stops(wind, [
    [0, '#ffe0a0', 1],
    [0.23, '#ffbf69', 0.96],
    [0.54, '#ffae62', 0.55],
    [0.82, '#f5ac73', 0.21],
    [1, '#fbc38d', 0],
  ]);
  const field = node('linearGradient', { id: 'v-field', gradientUnits: 'userSpaceOnUse' }, defs);
  stops(field, [
    [0, '#8ce1ff', 1],
    [0.26, '#72c8ff', 1],
    [0.57, '#78b5ff', 0.83],
    [0.83, '#779eff', 0.56],
    [1, '#7399f0', 0.14],
  ]);
  const air = node('radialGradient', { id: 'v-air' }, defs);
  stops(air, [
    [0, '#7bd8ff', 0],
    [0.82, '#78cfff', 0],
    [0.87, '#89e2ff', 0.88],
    [0.91, '#47a9ff', 0.23],
    [1, '#2d70ff', 0],
  ]);
  const haze = node('radialGradient', { id: 'v-haze' }, defs);
  stops(haze, [
    [0, '#16273e', 0.69],
    [0.55, '#0b1222', 0.58],
    [1, '#05080f', 1],
  ]);
  const blur = node(
    'filter',
    { id: 'v-soft', x: '-18%', y: '-30%', width: '136%', height: '160%' },
    defs
  );
  node('feGaussianBlur', { stdDeviation: '2.15' }, blur);
  return { defs, field, wind };
}
function addTraces(layer, curves, kind) {
  const id = 'v-lines-' + kind;
  node(
    'use',
    { href: '#' + id, filter: 'url(#v-soft)', opacity: kind === 'wind' ? 0.46 : 0.62 },
    layer
  );
  const group = node(
    'g',
    { id, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
    layer
  );
  return curves.map((curve) => ({
    curve,
    el: node(
      'path',
      {
        stroke: 'url(#v-' + (kind === 'wind' ? 'wind' : 'field') + ')',
        'stroke-width': curve.width * (kind === 'wind' ? 0.95 : 1.07),
        opacity: Math.min(0.96, curve.opacity * (kind === 'wind' ? 1.38 : 1.05)),
      },
      group
    ),
  }));
}
function makeStars(layer) {
  const rand = seededRandom(71105),
    stars = [];
  for (let i = 0; i < 43000; i++) {
    const h = 2 * rand() - 1,
      a = TAU * rand(),
      r = 34 + rand() * 26,
      ring = Math.sqrt(1 - h * h);
    stars.push({
      pt: new Vector3(r * ring * Math.cos(a), r * h, r * ring * Math.sin(a)),
      bin: Math.min(4, Math.floor(rand() ** 2.5 * 5)),
    });
  }
  const bins = ['#62748e', '#8397b2', '#b6c9db', '#e0ddce', '#cadbf8'].map((color, i) =>
    node(
      'path',
      {
        stroke: color,
        opacity: [0.44, 0.58, 0.69, 0.8, 0.95][i],
        'stroke-width': [0.65, 0.85, 1.08, 1.4, 1.8][i],
        'stroke-linecap': 'round',
        fill: 'none',
      },
      layer
    )
  );
  return (project, w, h) => {
    const data = ['', '', '', '', ''];
    for (const star of stars) {
      const p = project(star.pt);
      if (p.z < -0.98 || p.z > 1 || p.x < 0 || p.x > w || p.y < 0 || p.y > h) continue;
      data[star.bin] += 'M' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + 'h.05';
    }
    bins.forEach((bin, i) => bin.setAttribute('d', data[i]));
  };
}

function particleLayer(parent, paths) {
  const r = seededRandom(1162),
    particles = [];
  for (let i = 0; i < 1550; i++)
    particles.push({
      path: paths[i % paths.length],
      offset: r(),
      speed: 0.65 + r() * 0.62,
      trail: 0.02 + 0.12 * r() ** 1.6,
      bright: 0.18 + 0.77 * r() ** 1.6,
      jy: (r() - 0.5) * 0.047,
      jz: (r() - 0.5) * 0.047,
    });
  const bins = Array.from({ length: 6 }, (_, i) =>
    node(
      'path',
      {
        fill: 'none',
        stroke: i > 3 ? '#ffe3a7' : '#ffbb69',
        'stroke-linecap': 'round',
        'stroke-opacity': 0.13 + i * 0.131,
        'stroke-width': 0.55 + i * 0.12,
      },
      parent
    )
  );
  const head = new Vector3(),
    tail = new Vector3();
  function sample(path, t, out) {
    const n = Math.max(0, Math.min(1, t)) * 160,
      i = Math.min(159, Math.floor(n));
    return out.copy(path.samples[i]).lerp(path.samples[i + 1], n - i);
  }
  return function update(travel, project) {
    const d = ['', '', '', '', '', ''];
    for (const p of particles) {
      const t = (p.offset + (travel * p.speed) / p.path.length) % 1;
      const light = p.bright * smooth(0, 0.018, t) * (1 - smooth(0.33, 0.96, t));
      if (light < 0.08) continue;
      sample(p.path, t, head);
      sample(p.path, t - p.trail / p.path.length, tail);
      head.y += p.jy;
      tail.y += p.jy;
      head.z += p.jz;
      tail.z += p.jz;
      const a = project(tail);
      const x = a.x.toFixed(1),
        y = a.y.toFixed(1);
      const b = project(head);
      d[Math.min(5, Math.floor(light * 6))] +=
        'M' + x + ' ' + y + 'L' + b.x.toFixed(1) + ' ' + b.y.toFixed(1);
    }
    bins.forEach((el, i) => el.setAttribute('d', d[i]));
  };
}

// Three.js's SVGRenderer keeps OrbitControls, projection and picking coordinates available on
// devices without WebGL 2. Layer meshes use the same 3D sample points as the GPU path.
export async function createVectorWorld(host) {
  const renderer = new SVGRenderer(),
    scene = new Scene();
  renderer.autoClear = false;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  const root = node('g'),
    anchor = new SVGObject(root);
  scene.add(anchor);
  const { defs, wind, field } = definitions();
  renderer.domElement.append(defs);
  const backdrop = node('rect', { fill: '#050910' }, root),
    sky = node('rect', { fill: 'url(#v-haze)' }, root);
  const starGroup = node('g', {}, root),
    stars = makeStars(starGroup);
  const corona = node('image', { href: base + 'solar-corona.webp' }, root);
  const plasma = node(
    'image',
    { href: base + 'plasma-density.webp', width: 1, height: 1, preserveAspectRatio: 'none' },
    root
  );
  const shellLayer = node('g', {}, root),
    windLayer = node('g', {}, root),
    fieldLayer = node('g', {}, root);
  const edge = addTraces(shellLayer, boundaryCurves(), 'boundary');
  const windData = windCurves(),
    stream = addTraces(windLayer, windData, 'wind');
  const particles = particleLayer(windLayer, resampleWindPaths(windData));
  const blue = addTraces(fieldLayer, fieldCurves(), 'field');
  const bodyLayer = node('g', {}, root),
    air = node('ellipse', { fill: 'url(#v-air)' }, bodyLayer);
  const globes = await createSoftwareGlobes();
  bodyLayer.append(globes.sun.image, globes.earth.image);
  host.append(renderer.domElement);
  const transform = new Matrix4(),
    old = new Matrix4(),
    view = new Vector3(),
    radial = new Vector3(),
    temp = new Vector3(),
    projected = new Vector3();
  let w = 1,
    h = 1,
    scale = 1,
    drawnScale = 0,
    dirty = true,
    mode = 'composite',
    lastTravel = -100;
  function project(p) {
    projected.copy(p).applyMatrix4(transform);
    projected.x *= w / 2;
    projected.y *= -h / 2;
    return projected;
  }
  function local(p) {
    temp.set(EARTH.x + p.x * scale, p.y, p.z);
    return project(temp);
  }
  function setGradient(gradient, a, b) {
    const p = local(a);
    gradient.setAttribute('x1', p.x);
    gradient.setAttribute('y1', p.y);
    const q = local(b);
    gradient.setAttribute('x2', q.x);
    gradient.setAttribute('y2', q.y);
  }
  function paintPlane() {
    const corner = (x, y) => local(new Vector3(x, radial.y * y, radial.z * y)).clone();
    const a = corner(-3.5, 3.65),
      b = corner(12.5, 3.65),
      c = corner(-3.5, -3.55);
    plasma.setAttribute(
      'transform',
      'matrix(' + [b.x - a.x, b.y - a.y, c.x - a.x, c.y - a.y, a.x, a.y].join(' ') + ')'
    );
  }
  return {
    resize(width, height) {
      w = width;
      h = height;
      renderer.setSize(w, h);
      dirty = true;
      for (const rect of [backdrop, sky]) {
        rect.setAttribute('x', -w / 2);
        rect.setAttribute('y', -h / 2);
        rect.setAttribute('width', w);
        rect.setAttribute('height', h);
      }
    },
    setMode(value) {
      mode = value;
      fieldLayer.style.display = value === 'wind' ? 'none' : '';
      windLayer.style.display = value === 'field' ? 'none' : '';
      plasma.setAttribute('opacity', value === 'wind' ? '.52' : '1');
      lastTravel = -100;
      dirty = true;
    },
    draw(time, travel, reading, camera) {
      scale = reading.distance / 10.2;
      transform.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const moved = !old.equals(transform) || dirty;
      const change = moved || Math.abs(scale - drawnScale) > 0.0018;
      if (moved) {
        old.copy(transform);
        camera.getWorldDirection(view);
        radial.set(0, -view.z, view.y).normalize();
        anchor.position.copy(camera.position).addScaledVector(view, 29);
        renderer.render(scene, camera);
        stars(
          (pt) => {
            const p = project(pt);
            p.x += w / 2;
            p.y += h / 2;
            return p;
          },
          w,
          h
        );
        starGroup.setAttribute('transform', 'translate(' + -w / 2 + ' ' + -h / 2 + ')');
      }
      if (change) {
        setGradient(wind, new Vector3(SUN.x - EARTH.x, 0, 0), new Vector3(10.8, 0, 0));
        setGradient(field, new Vector3(-NOSE, 0, 0), new Vector3(12.2, 0, 0));
        paintPlane();
        for (const { el, curve } of [...edge, ...stream, ...blue])
          el.setAttribute('d', pathData(curve.points, local));
        drawnScale = scale;
      }
      if (mode !== 'field' && (change || Math.abs(travel - lastTravel) > 0.047)) {
        particles(travel, local);
        lastTravel = travel;
      }
      const pixels = (w / (camera.right - camera.left)) * camera.zoom;
      const sun = project(SUN).clone(),
        earth = project(EARTH).clone(),
        rs = SUN_RADIUS * pixels,
        re = EARTH_RADIUS * pixels;
      if (moved) {
        setImage(corona, sun.x, sun.y, rs * 2.9);
        setImage(globes.sun.image, sun.x, sun.y, rs);
        setImage(globes.earth.image, earth.x, earth.y, re);
        air.setAttribute('cx', earth.x);
        air.setAttribute('cy', earth.y);
        air.setAttribute('rx', re * 1.15);
        air.setAttribute('ry', re * 1.15);
        if (sun.z < earth.z) bodyLayer.append(air, globes.earth.image, globes.sun.image);
        else bodyLayer.append(globes.sun.image, air, globes.earth.image);
      }
      globes.sun.render(time, camera, 2 * rs);
      globes.earth.render(time, camera, 2 * re);
      dirty = false;
      return scale;
    },
  };
}

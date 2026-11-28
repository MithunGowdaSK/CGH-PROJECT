import { Vector3 } from 'three';
import { EARTH, SUN, surfacePoint } from '../scene/geometry.js';

const ns = 'http://www.w3.org/2000/svg';
const labels = [
  {
    id: 'sun',
    title: 'SUN',
    pos: SUN.clone().add(new Vector3(-0.65, 1.49, 0.22)),
    dx: -24,
    dy: -21,
  },
  {
    id: 'earth',
    title: 'EARTH',
    pos: EARTH.clone().add(new Vector3(0.21, 0.68, 0.4)),
    dx: 18,
    dy: -26,
  },
  {
    id: 'boundary',
    title: 'MAGNETOPAUSE',
    pos: surfacePoint(-2.24, Math.PI - 0.25).add(EARTH),
    dx: -20,
    dy: 24,
  },
  {
    id: 'tail',
    title: 'MAGNETOTAIL',
    pos: surfacePoint(5.9, 0.36, 0.9).add(EARTH),
    dx: 19,
    dy: -19,
  },
];

export function createAnnotations() {
  const layer = document.querySelector('#callouts'),
    axis = document.querySelector('#axes');
  const items = labels.map((item) => {
    const el = document.createElement('div');
    el.className = 'callout callout-' + item.id;
    const svg = document.createElementNS(ns, 'svg'),
      path = document.createElementNS(ns, 'path');
    const dot = document.createElement('i'),
      text = document.createElement('span');
    svg.append(path);
    dot.className = 'pin';
    text.textContent = item.title;
    el.append(svg, dot, text);
    layer.append(el);
    return { ...item, el, path, text };
  });
  const axes = [
    { name: 'X', v: new Vector3(1, 0, 0), color: '#ec93a0' },
    { name: 'Y', v: new Vector3(0, 1, 0), color: '#98d2a7' },
    { name: 'Z', v: new Vector3(0, 0, 1), color: '#a49ae8' },
  ].map((a) => {
    const line = document.createElementNS(ns, 'line'),
      label = document.createElementNS(ns, 'text');
    line.setAttribute('x1', '34');
    line.setAttribute('y1', '35');
    line.setAttribute('stroke', a.color);
    line.setAttribute('stroke-width', '1.15');
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('dominant-baseline', 'central');
    label.setAttribute('fill', a.color);
    label.setAttribute('font-size', '10');
    label.textContent = a.name;
    axis.append(line, label);
    return { ...a, line, label };
  });
  const hub = document.createElementNS(ns, 'circle');
  hub.setAttribute('cx', '34');
  hub.setAttribute('cy', '35');
  hub.setAttribute('r', '2.2');
  hub.setAttribute('fill', '#d2d7e1');
  axis.append(hub);
  const p = new Vector3();
  return function update(camera, w, h, mode, pressureScale) {
    const small = w < 590;
    for (const a of items) {
      p.copy(a.pos);
      if (a.id === 'boundary' || a.id === 'tail') p.x = EARTH.x + (p.x - EARTH.x) * pressureScale;
      p.project(camera);
      const x = ((p.x + 1) * w) / 2,
        y = ((1 - p.y) * h) / 2;
      const crowded = small && (a.id === 'tail' || a.id === 'boundary');
      const hidden =
        p.z < -1 ||
        p.z > 1 ||
        x < 14 ||
        x > w - 20 ||
        y < 34 ||
        y > h - 24 ||
        crowded ||
        (mode === 'wind' && a.id === 'tail');
      a.el.hidden = hidden;
      if (hidden) continue;
      const leaderX = a.id === 'sun' && x < 83 ? Math.abs(a.dx) : a.dx;
      const dx = leaderX * (small ? 0.65 : 1),
        dy = a.dy * (small ? 0.7 : 1);
      const sign = Math.sign(dx),
        end = dx + 9 * sign;
      a.path.setAttribute('d', 'M0 0 L' + dx + ' ' + dy + ' H' + end);
      a.text.style.left = end + sign * 5 + 'px';
      a.text.style.top = dy - 7.5 + 'px';
      a.text.style.transform = sign < 0 ? 'translateX(-100%)' : '';
      a.el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    }
    for (const a of axes) {
      p.copy(a.v).transformDirection(camera.matrixWorldInverse);
      // A small oblique projection exposes depth when Z points directly toward the viewer.
      const x = p.x * 0.91 - p.z * 0.4,
        y = -p.y * 0.91 + p.z * 0.37;
      a.line.setAttribute('x2', String(34 + x * 20));
      a.line.setAttribute('y2', String(35 + y * 20));
      a.label.setAttribute('x', String(34 + x * 29));
      a.label.setAttribute('y', String(35 + y * 29));
    }
  };
}

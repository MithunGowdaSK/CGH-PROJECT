import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advance,
  createClock,
  formatTime,
  measure,
  seededRandom,
} from '../src/model/simulation.js';
import {
  EARTH_RADIUS,
  NOSE,
  TAIL,
  radiusAt,
  surfacePoint,
  tailCenter,
} from '../src/scene/geometry.js';
import { fieldCurves } from '../src/scene/field-lines.js';
import { windCurves, resampleWindPaths } from '../src/scene/solar-wind.js';

test('pause, resume and the selected rate use a single clock', () => {
  const clock = createClock();
  assert.equal(advance(clock, 1), 1);
  clock.playing = false;
  clock.rate = 4;
  assert.equal(advance(clock, 12), 1);
  clock.playing = true;
  assert.equal(advance(clock, 0.5), 3);
  assert.equal(advance(clock, -2), 3);
  assert.equal(advance(clock, NaN), 3);
  assert.equal(formatTime(3661.99), '01:01:01');
});

test('pressure changes the displayed dayside standoff', () => {
  assert.deepEqual(measure(0), { speed: 428, field: 5.4, distance: 10.2 });
  assert.ok(measure(10).speed > measure(0).speed);
  assert.ok(measure(10).distance < measure(0).distance);
  for (let t = -90; t < 2400; t += 7.1) {
    const p = measure(t);
    assert.ok(p.speed > 400 && p.speed < 455);
    assert.ok(p.field > 4.5 && p.field < 6.3);
    assert.ok(p.distance > 9.7 && p.distance < 10.8);
  }
});

test('a closed nose opens into an extended finite tail', () => {
  assert.equal(radiusAt(-NOSE), 0);
  assert.ok(TAIL > 3 * NOSE);
  for (let x = -NOSE; x < TAIL; x += 0.12) {
    const p = surfacePoint(x, 0.71);
    assert.ok(Math.abs(Math.hypot(p.y - tailCenter(x), p.z / 0.89) - radiusAt(x)) < 1e-8);
  }
});

test('closed dipole traces meet Earth at both magnetic hemispheres', () => {
  const curves = fieldCurves().filter((c) => c.points.at(-1).x < 10);
  assert.equal(curves.length, 60);
  for (const c of curves) {
    const ends = [c.points[0], c.points.at(-1)];
    for (const p of ends) assert.ok(Math.abs(p.length() - EARTH_RADIUS) < 1e-6);
    assert.ok(ends[0].y > 0 && ends[1].y < 0);
  }
});

test('wind streamlines skirt the shared magnetopause and remain monotonic downwind', () => {
  for (const { points } of windCurves()) {
    let previous = -Infinity;
    for (const p of points) {
      assert.ok(p.x > previous);
      previous = p.x;
      if (p.x < -NOSE) continue;
      assert.ok(Math.hypot(p.y - tailCenter(p.x), p.z / 0.89) > radiusAt(p.x));
    }
  }
});

test('arc-length tables preserve both ends and keep tracers moving smoothly', () => {
  const curves = windCurves(),
    paths = resampleWindPaths(curves);
  for (const [i, path] of paths.entries()) {
    assert.ok(path.samples[0].distanceTo(curves[i].points[0]) < 1e-7);
    assert.ok(path.samples.at(-1).distanceTo(curves[i].points.at(-1)) < 2e-6);
    const expected = path.length / 160;
    for (let j = 1; j < path.samples.length; j++) {
      const step = path.samples[j].distanceTo(path.samples[j - 1]);
      assert.ok(step > expected * 0.95 && step < expected * 1.01);
    }
  }
});

test('identical seeds reproduce the same scene', () => {
  const a = seededRandom(222),
    b = seededRandom(222);
  for (let i = 0; i < 50; i++) assert.equal(a(), b());
});

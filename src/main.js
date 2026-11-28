import './style.css';
import { advance, createClock, measure, MODES, SPEEDS } from './model/simulation.js';
import { createCamera } from './scene/camera.js';
import { createWorld } from './scene/world.js';
import { createAnnotations } from './ui/annotations.js';
import { createDashboard } from './ui/dashboard.js';

const host = document.querySelector('#canvas-host'),
  message = document.querySelector('#stage-message');
const clock = createClock(),
  orbit = createCamera(host),
  annotate = createAnnotations();
let mode = 'composite',
  world = null,
  simulatedTravel = 0,
  previousStamp = null,
  width = 1,
  height = 1;
const dashboard = createDashboard({
  togglePlay() {
    clock.playing = !clock.playing;
    return clock.playing;
  },
  setRate(value) {
    if (SPEEDS.includes(value)) clock.rate = value;
  },
  setMode(value) {
    if (MODES.includes(value)) {
      mode = value;
      world?.setMode(mode);
    }
  },
  reset: () => orbit.reset(),
});
function resize() {
  const r = host.getBoundingClientRect();
  width = Math.max(1, r.width);
  height = Math.max(1, r.height);
  world?.resize(width, height);
  orbit.resize(width, height);
}
new ResizeObserver(resize).observe(host);
document.addEventListener('visibilitychange', () => {
  previousStamp = null;
});
function frame(stamp) {
  const elapsed =
    previousStamp === null || document.hidden ? 0 : Math.max(0, (stamp - previousStamp) / 1000);
  previousStamp = stamp;
  const old = clock.time,
    time = advance(clock, elapsed),
    reading = measure(time);
  simulatedTravel += (time - old) * 1.52 * (reading.speed / 428);
  orbit.update(Math.min(0.15, elapsed));
  const scale = world.draw(time, simulatedTravel, reading, orbit.camera);
  annotate(orbit.camera, width, height, mode, scale);
  dashboard.render(time);
  requestAnimationFrame(frame);
}

async function start() {
  try {
    world = await createWorld(host);
    world.setMode(mode);
    resize();
    message.hidden = true;
    dashboard.reflectPlay(clock.playing);
    requestAnimationFrame(frame);
  } catch (error) {
    console.error('Could not initialize the simulation:', error);
    message.textContent =
      'The 3D view could not start. Check that WebGL 2 is enabled, then reload.';
    document.querySelector('#run-status span').textContent = 'Renderer unavailable';
    document.querySelector('#run-status').classList.add('paused');
    for (const id of ['playback', 'rate', 'mode', 'reset'])
      document.getElementById(id).disabled = true;
  }
}
start();

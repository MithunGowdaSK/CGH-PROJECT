// Model time is measured in simulated seconds. All readouts and animation use this clock.
export const SPEEDS = [0.5, 1, 2, 4];
export const MODES = ['composite', 'field', 'wind'];

export function createClock() {
  return { time: 0, playing: true, rate: 1 };
}

export function advance(clock, seconds) {
  if (clock.playing && Number.isFinite(seconds) && seconds > 0) {
    clock.time += seconds * clock.rate;
  }
  return clock.time;
}

export function measure(time) {
  const speed =
    428 + 13 * Math.sin(time / 37) + 6.1 * Math.sin(time / 10) + 2.3 * Math.sin(time / 3.7);
  const field =
    5.4 + 0.42 * Math.sin(time / 28) + 0.22 * Math.sin(time / 7.6) + 0.08 * Math.sin(time / 2.5);
  const density = 5.0 + 0.45 * Math.sin(time / 43) + 0.15 * Math.sin(time / 8.8);
  const pressureRatio = (density / 5) * (speed / 428) ** 2;
  const distance = 10.2 * pressureRatio ** (-1 / 6);
  return { speed, field, distance };
}

export function formatTime(time) {
  const seconds = Math.floor(Math.max(0, time));
  const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  return parts.map((part) => String(part).padStart(2, '0')).join(':');
}

export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

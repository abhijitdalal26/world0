import { MathUtils } from "three";

export type WeatherFrame = {
  time: number;
  strength: number;
  gust: number;
  flash: number;
  bolt: number;
  bearing: number;
  thunder: number;
  active: boolean;
};
const smooth = MathUtils.smoothstep;
export const stormDuration = 48;

// Run on simulation time. Lighting presets and the ride clock reset by K
// are independent of the weather. A preview uses the very same envelope.
export function weatherCycle(random = Math.random) {
  const frame: WeatherFrame = {
    time: 0,
    strength: 0,
    gust: 0,
    flash: 0,
    bolt: 0,
    bearing: 0,
    thunder: 0,
    active: false,
  };
  let onset = 0,
    strike = 0,
    rumble = Infinity,
    last = -Infinity;
  function schedule(delay: number) {
    onset = frame.time + delay;
    strike = onset + 10;
    last = -Infinity;
    rumble = Infinity;
  }
  function reset() {
    frame.strength =
      frame.time =
      frame.gust =
      frame.flash =
      frame.thunder =
      frame.bolt =
        0;
    clearing = -Infinity;
    frame.active = false;
    schedule(90 + random() * 60);
  }
  let clearing = -Infinity,
    peak = 0;
  function calm() {
    if (frame.active) {
      clearing = frame.time;
      peak = frame.strength;
      schedule(150 + random() * 120);
    }
  }
  reset();
  function preview() {
    if (!frame.active) schedule(0);
  }
  function update(dt: number, heading: number, reduced = false) {
    frame.time += dt;
    const t = frame.time;
    if (t - onset >= stormDuration) schedule(150 + random() * 120);
    const age = t - onset;
    frame.active = age >= 0;
    frame.strength = smooth(age, 0, 10) * (1 - smooth(age, 34, stormDuration));
    if (t - clearing < 5) {
      frame.active = true;
      frame.strength = peak * (1 - smooth(t - clearing, 0, 5));
    }
    frame.gust =
      frame.strength *
      (0.55 + 0.27 * Math.sin(t * 1.26) + 0.18 * Math.sin(t * 2.31));
    if (t >= strike && age <= 34) {
      frame.bolt++;
      frame.bearing = heading + (random() - 0.5) * 0.74;
      last = t;
      rumble = t + 1.3 + random() * 1.9;
      strike = t + 6 + random() * 6;
    }
    if (t >= rumble) {
      frame.thunder++;
      rumble = Infinity;
    }
    frame.flash = reduced ? 0 : Math.exp(-5 * (t - last));
    return frame;
  }
  return { reset, preview, update, frame, calm };
}

export function swellScale(strength: number) {
  return 1 + 0.54 * strength;
}

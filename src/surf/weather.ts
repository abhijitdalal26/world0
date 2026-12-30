import { MathUtils } from "three";

export type WeatherFrame = {
  time: number;
  strength: number;
  front?: number;
  darkness: number;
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
    darkness: 0,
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
  }
  function silence() {
    last = -Infinity;
    rumble = Infinity;
  }
  function reset() {
    frame.front = 0;
    frame.strength =
      frame.time =
      frame.gust =
      frame.flash =
      frame.thunder =
      frame.bolt =
        0;
    battle = frame.darkness = 0;
    battleStrike = Infinity;
    clearing = -Infinity;
    frame.active = false;
    silence();
    schedule(90 + random() * 60);
  }
  let battle = 0,
    battleStrike = Infinity,
    peakDarkness = 0;
  let clearing = -Infinity,
    peak = 0;
  function calm() {
    if (frame.active) {
      clearing = frame.time;
      silence();
      peak = frame.strength;
      peakDarkness = frame.darkness;
      battle = 0;
      battleStrike = Infinity;
      schedule(150 + random() * 120);
    }
  }
  reset();
  function preview() {
    if (!frame.active) schedule(0);
  }
  function update(dt: number, heading: number, reduced = false, hp = 0) {
    frame.time += dt;
    const t = frame.time;
    if (t - onset >= stormDuration) schedule(150 + random() * 120);
    const age = t - onset;
    frame.active = age >= 0;
    frame.front = smooth(age, -15, 4) * (1 - smooth(age, 7, 16));
    frame.strength = smooth(age, 0, 10) * (1 - smooth(age, 34, stormDuration));
    // Layer the den over the passing weather. A retreat leaves the ocean's
    // own clock running. Damage deepens the cloud cover even in an existing storm.
    const target =
      hp <= 0
        ? 0
        : hp > 70
          ? 0.34 + (100 - hp) * 0.005
          : hp > 40
            ? 0.62 + (70 - hp) * 0.005
            : 0.91 + (40 - hp) * 0.003;
    battle += MathUtils.clamp(
      Math.min(1, target) - battle,
      -dt * 0.18,
      dt * 0.2,
    );
    frame.darkness = battle * battle;
    if (t - clearing < 5) {
      frame.active = true;
      const fade = 1 - smooth(t - clearing, 0, 5);
      frame.strength = peak * fade;
      frame.darkness = Math.max(frame.darkness, peakDarkness * fade);
    }
    frame.strength = Math.max(frame.strength, battle);
    frame.active ||= battle > 0;
    frame.gust =
      frame.strength *
      (0.55 + 0.27 * Math.sin(t * 1.26) + 0.18 * Math.sin(t * 2.31));
    if (t >= rumble) {
      frame.thunder++;
      rumble = Infinity;
    }
    const charged = hp > 0 && hp <= 70 && battle >= 0.57;
    if (!charged) battleStrike = Infinity;
    else if (!Number.isFinite(battleStrike)) battleStrike = t + 1;
    // Share one discharge and thunder queue. A natural and a battle storm
    // must never stack flashes or overwrite a pending thunder roll.
    if (((t >= strike && age <= 34) || t >= battleStrike) && t - last >= 4) {
      frame.bolt++;
      frame.bearing = heading + (random() - 0.5) * 0.74;
      last = t;
      rumble = t + 1.3 + random() * 1.9;
      if (age >= 0) strike = t + 6 + random() * 6;
      if (charged) battleStrike = t + (hp <= 40 ? 4.5 : 8) + random() * 3;
    }
    frame.flash = reduced ? 0 : Math.exp(-5 * (t - last));
    return frame;
  }
  return { reset, preview, update, frame, calm };
}

// The ordinary swell follows the squall. The pressure of the fight adds a
// second rise, even when a passing storm already has rain at full strength.
// Sheltering the very ends of the ramps keeps the gold entry strips visible.
export function swellScale(
  strength: number,
  darkness = 0,
  tipDistance = Infinity,
  time = 0,
) {
  const open = smooth(tipDistance, 1.5, 6.5);
  const sheltered = 0.2 * strength + 0.1 * darkness;
  // Groups of heavier seas build and subside over several seconds.
  // Cross-swell peaks meeting a tall set during these surges produce
  // the largest faces. Avoid piling a surge over a telegraphed boss slam.
  let surge = 0;
  if (strength > 0 && open > 0 && darkness < 1) {
    const beat = Math.sin(0.51 * time + 0.67 * Math.sin(0.29 * time));
    surge =
      0.76 * smooth(strength, 0.4, 1) * smooth(beat, 0, 1) * (1 - darkness);
  }
  const offshore = 0.54 * strength + 0.56 * darkness + surge;
  return 1 + MathUtils.lerp(sheltered, offshore, open);
}

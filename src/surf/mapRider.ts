import { skyhookAttempts } from "./skyhookIntro";
import { falls, insideCoast } from "./wildCoasts";
import { tidalRide, maelstrom, inTideLane, opening, passage } from "./tides";
import {
  approachSpeed,
  weightShift,
  walkSpeed,
  runSpeed,
  reachAt,
  landingPhase,
  running,
} from "./islandGait";
import { isRing, stuntSites, stuntRun, wing } from "./stuntRuns";
import { avoidCaldera, stuntArt } from "./stuntArt";
import { oceanRegions } from "./oceanRegions";
import { kiteRig, kiteRide } from "./kite";
import { seaLandmarks } from "./seaLandmarks";
import { combatRig } from "./combatRig";
import { beachCarry, pedestrianScale, type streetWalk } from "./streetWalk";
import * as T from "three";
import { polarTerrain } from "./polarTerrain";
import { rampArt } from "./rampArt";
import { iceSurface, rampAt, slide, slope } from "./iceRamps";
import { icebergs } from "./icebergs";
import { rampStarts, polarWeight, thaw, inRun, kickers } from "./polar";
import { siteUnit, type Island } from "../layout";
import { mapBounds } from "../navigation";
import { swellScale, weatherCycle } from "./weather";
import { airCourses } from "./airCourses";
import { coastCourses, coastStarts } from "./coastCourses";
import { dolphinStart, dolphins } from "./dolphins";
import { aerials } from "./aerials";
import { armSample, den, worldPoint } from "./krakenPath";
import { kraken } from "./kraken";
import { powerRun } from "./powers";
import { powerVisuals } from "./powerVisuals";
import { findBoard } from "./loadout";
import { transferCrest, waveTricks } from "./waveTricks";
import { encounterAudio } from "./encounterAudio";
import { rideMusic } from "./rideMusic";
import { rideHud } from "./rideScore";
import { createSurfSound } from "./sound";
import {
  boardYaw,
  landingBrace,
  newRide,
  releaseJump,
  step,
  surface,
  type RideEvent,
} from "./ride";
import { ridingWater, riderScale as unit } from "./mapWater";
import { batchOutfit } from "./rigBatch";
import { handWash } from "./handWash";
import { quietRide, type QuietMode } from "./quietRide";
import { buoyStart, slalomGates } from "./slalom";
import { surfer } from "./compass";
import { passingWhale } from "./seaLife";
import { railMoves } from "./railMoves";

// The gold catches sway by less than 0.2 world units. Center the sheltered
// patches on their rest positions instead of shifting the sea with each arm.
const rampTips = [0, 1, 2].map((index) => {
  const point = armSample(index, 0.915, 0, new T.Vector4());
  const tip = worldPoint(point.x, point.z);
  return { x: tip.x - den.x, z: tip.z - den.z };
});

// Intersect the radial shoreline used by terrain(). Its sand and grass
// bands are scaled copies of the same polygon, including concave bays.
export function shoreFraction(i: Island, x: number, z: number) {
  const dx = x - i.x,
    dz = z - i.z;
  if (dx === 0 && dz === 0) return 0;
  let fraction = Infinity;
  for (let k = 0; k < i.points.length; k++) {
    const [ax, az] = i.points[k],
      [bx, bz] = i.points[(k + 1) % i.points.length];
    const ex = bx - ax,
      ez = bz - az,
      den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-10) continue;
    const u = (ax * dz - az * dx) / den,
      t = (ax * ez - az * ex) / den;
    if (u >= 0 && u <= 1 && t > 0) fraction = Math.min(fraction, 1 / t);
  }
  return fraction;
}
export function shoreHeight(f: number) {
  const bands = [
    [0.88, 0.38],
    [0.902, 0.315],
    [0.933, 0.135],
    [0.989, 0.09],
    [1, 0.01],
  ];
  if (f <= bands[0][0]) return 0.38;
  for (let k = 1; k < bands.length; k++) {
    const [a, h] = bands[k - 1],
      [b, j] = bands[k];
    if (f <= b) return h + ((j - h) * (f - a)) / (b - a);
  }
  return 0;
}
// Pick a navigable channel along the chosen island. Prefer a long clear
// run framed by other shores, with room for the camera behind the tail.
export function launchChannel(island: Island, islands: Island[]) {
  const framingRange = 5.25;
  const nearby = islands.filter(
    (i) =>
      Math.hypot(i.x - island.x, i.z - island.z) < island.outer + i.outer + 30,
  );
  let hasChannel = false;
  let best = -Infinity,
    start = newRide(0, 0, 0);
  // In tight clusters a tangent may be boxed in. Search oblique exits
  // only when neither direction offers at least ten units of clear water.
  for (const angle of [1.54, 1.19, 1.82, 0.85, 2.1]) {
    for (const [px, pz] of island.points) {
      const d = Math.hypot(px, pz),
        offset = 1 + 3.5 / d;
      const x = island.x + px * offset,
        z = island.z + pz * offset;
      for (const side of [-1, 1]) {
        const heading = Math.atan2(px, pz) + side * angle;
        const dx = Math.sin(heading),
          dz = Math.cos(heading);
        let run = 0,
          left = 0,
          right = 0;
        for (let j = -2; j <= 21; j += 0.75) {
          const u = x + j * dx,
            v = z + j * dz;
          let clear = true;
          for (const i of nearby) {
            const a = i.x - u,
              b = i.z - v;
            if (
              Math.abs(a) > i.outer + framingRange ||
              Math.abs(b) > i.outer + framingRange
            )
              continue;
            const gap = Math.hypot(a, b) - i.r;
            if (
              gap < i.outer - i.r + 1 &&
              shoreFraction(i, u, v) < 1 + 0.55 / i.r
            ) {
              clear = false;
              break;
            }
            if (j > 1 && gap < framingRange) {
              if (a * dz - b * dx > 0) left++;
              else right++;
            }
          }
          if (!clear) break;
          run++;
        }
        const clearRun = (run - 1) * 0.75 - 2 >= 10;
        const score =
          run + 0.35 * (left + right) + Math.min(left, right) * 0.75;
        if (clearRun !== hasChannel ? clearRun : score > best) {
          hasChannel = clearRun;
          best = score;
          start = newRide(x / unit, z / unit, heading);
        }
      }
    }
    if (hasChannel) break;
  }
  return start;
}
const starts = [
  ...rampStarts,
  ...coastStarts,
  dolphinStart,
  buoyStart,
  ...oceanRegions,
  ...stuntSites,
];
export function mapRider(islands: Island[], status: (name: string) => void) {
  const water = ridingWater(islands);
  const ice = icebergs(islands, water.heightAt);
  const jumps = rampArt();
  const courses = airCourses(water.group);
  const coast = coastCourses(water.group, water.heightAt);
  const slalom = slalomGates(
    water.group,
    (x, z) => navigable(x / unit, z / unit) > 0.5 && !rampAt(x, z, 10),
  );
  water.group.add(ice.group, jumps.group);
  let mountains: T.Group | undefined;
  const climate = weatherCycle();
  const quiet = quietRide();
  const wash = handWash(water.group);
  let peaceful = rideHud.getSnapshot().peaceful;
  const activities: Record<string, QuietMode> = {
    KeyR: "sit",
    KeyP: "paddle",
    KeyC: "cruise",
  };
  const whale = passingWhale(water.group, water.depthAt, water.heightAt);
  const pod = dolphins(water.group, water.depthAt, water.heightAt);
  const tricks = waveTricks();
  const rails = railMoves();
  let launchCrest: number | undefined,
    transferUntil = -Infinity;
  const air = aerials();
  const powers = powerRun();
  const showPowers = powerVisuals(water.group, unit);
  let special: "heavy" | "ultimate" | undefined;
  let trigger = false;
  let activate = false,
    skill = false;
  const boss = kraken(water.group);
  const wet = (x: number, z: number) => water.depthAt(x * unit, z * unit);
  const navigable = (x: number, z: number) =>
    z * unit < -thaw + 7
      ? Math.min(wet(x, z), ice.clearance(x * unit, z * unit) / 2)
      : wet(x, z);
  const project = (x: number, z: number, t: number) => ({
    height:
      (surface(x, z, t).height * wet(x, z) * water.amplitude +
        water.slamAt(x * unit, z * unit, t).height) /
      unit,
  });
  const music = rideMusic(rideHud.setMusic, rideHud.getSnapshot().levels.music);
  const sound = createSurfSound({
    levels: rideHud.getSnapshot().levels,
    enabled: rideHud.getSnapshot().sound,
    createContext: () => new AudioContext(),
    onFailure: () => rideHud.setSound(false),
  });
  const foley = encounterAudio((kind) => {
    // Compute stereo pan from the Kraken's bearing relative to the rider.
    const bx = den.x - ride.x * unit,
      bz = den.z - ride.z * unit;
    const dist = Math.hypot(bx, bz) || 1;
    const right =
      (bx * Math.cos(ride.heading) - bz * Math.sin(ride.heading)) / dist;
    sound.cue(kind, 1, boss.near ? right * 0.72 : 0);
  }, sound.sample);
  const model = surfer();
  const kite = kiteRide();
  const drawKite = kiteRig(water.group, model.hands);
  const stunts = stuntRun(skyhookAttempts()),
    showRun = stuntArt(water.group);
  const scenery = seaLandmarks(water.group);
  const tide = tidalRide();
  model.mapOutfit();
  batchOutfit(model.root);
  // Keep the rider legible against the dark water without adding lights or
  // changing the atlas palette. Vertex colors preserve the outfit pattern.
  const moonlight = { value: 0 };
  function shade(part: T.Object3D) {
    if (!(
      part instanceof T.Mesh && part.material instanceof T.MeshStandardMaterial
    ))
      return;
    part.material.onBeforeCompile = (shader) => {
      shader.uniforms.moonlight = moonlight;
      shader.fragmentShader =
        "uniform float moonlight;\n" +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `float rim = 1. - max(0.,dot(normal,normalize(vViewPosition)));
          // Cool water bounce on the underside and a grazing sheen on wet gear.
          float skyward = (vec4(normal,0.)*viewMatrix).y;
          outgoingLight += (1.-moonlight)*(
            vec3(.11,.23,.26)*rim*rim*rim*(.65+.35*skyward)
            + diffuseColor.rgb*vec3(.01,.12,.17)*max(0.,-skyward));
          outgoingLight += moonlight * (diffuseColor.rgb * .15 + vec3(.08,.16,.24)*rim*rim);
          #include <opaque_fragment>`,
        );
    };
  }
  model.root.traverseVisible(shade);
  const gear = combatRig(model.root);
  let previewUntil = -1;
  // The water shader supplies the moving contact shadow at sea. Only
  // rasterize the articulated silhouette into the map shadow on land.
  function castOnLand(enabled: boolean) {
    model.root.traverse((part) => {
      if (part instanceof T.Mesh) part.castShadow = enabled;
    });
  }
  model.root.scale.setScalar(unit);
  const limits = mapBounds(islands);
  let ride = newRide(0, 0, 0),
    remountTurn = 0,
    land: Island | undefined,
    beach = 0,
    gait = 0,
    phase = 0,
    carry = 0,
    walkPace = 0,
    hitStop = 0,
    pressure = 0,
    previousRise = 0,
    pop = false;
  let shoreScale = unit;
  const groundPose = { forward: 0, side: 0, pivot: 0, drive: 0, velocity: 0 };
  // Sample the actual island bands in local foot space. The flat campus
  // doesn't need terrain probes or extra building raycasts.
  function measureSlope(
    i: Island,
    x: number,
    z: number,
    fraction: number,
    dx: number,
    dz: number,
  ) {
    const d = shoreScale * 0.31;
    const h = siteUnit(i) * shoreHeight(fraction);
    function rise(a: number, b: number) {
      const v =
        siteUnit(i) * shoreHeight(shoreFraction(i, x + d * a, z + d * b));
      return T.MathUtils.clamp((v - h) / d, -0.64, 0.64);
    }
    groundPose.forward = (rise(dx, dz) - rise(-dx, -dz)) * 0.5;
    groundPose.side = (rise(dz, -dx) - rise(-dz, dx)) * 0.5;
  }
  const keys = new Set<string>();
  function locate(x: number, z: number) {
    return islands.find(
      (i) =>
        Math.abs(x - i.x) <= i.outer &&
        Math.abs(z - i.z) <= i.outer &&
        shoreFraction(i, x, z) <= 1,
    );
  }
  function locateStart(id: string, x: number, z: number) {
    const island =
      islands.find((i) => i.company.id === id) ??
      islands.reduce((a, b) =>
        Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? a : b,
      );
    previewUntil = -1;
    special = undefined;
    const start = starts.find((s) => s.id === id);
    ride = start
      ? newRide(start.x / unit, start.z / unit, start.heading)
      : launchChannel(island, islands);
    shoreScale = unit;
    land = undefined;
    castOnLand(false);
    kite.reset();
    stunts.start(id);
    tide.reset();
    water.reset();
    pod.reset();
    slalom.reset();
    coast.reset();
    courses.reset();
    launchCrest = undefined;
    transferUntil = -Infinity;
    quiet.reset();
    rideHud.reset();
    sound.setEnabled(rideHud.getSnapshot().sound);
    climate.reset();
    powers.reset();
    boss.reset();
    foley.reset();
    skill = false;
    air.reset();
    activate = false;
    ride.boardId = rideHud.getSnapshot().board;
    model.setBoard(ride.boardId).traverseVisible(shade);
    rails.reset();
    tricks.reset(0);
    phase = beach = gait = walkPace = remountTurn = 0;
    groundPose.drive = groundPose.velocity = 0;
    pressure = previousRise = 0;
    carry = 0;
    keys.clear();
    trigger = false;
    pop = false;
    model.root.visible = true;
    status("Surfing");
    model.root.position.set(ride.x * unit, 0, ride.z * unit);
  }
  function canRest() {
    return (
      !land &&
      !beach &&
      !ride.air &&
      !ride.recovery &&
      !boss.state &&
      powers.active !== "Dive"
    );
  }
  function settle() {
    keys.clear();
    special = undefined;
    trigger = pop = activate = skill = false;
    ride.charge = 0;
    tricks.reset(ride.elapsed);
    air.reset();
    powers.beach(ride.elapsed);
    climate.reset();
    rideHud.endChain();
  }
  function input(code: string, down: boolean) {
    if (code === "CancelJump") {
      keys.delete("Space");
      pop = false;
      ride.charge = 0;
      return;
    }
    if (code === "KeyJ" && down) {
      if (!kite.equipped) return;
      kite.release();
      ride.charge = 0;
      return;
    }
    if (code === "Mix") {
      const { levels, music: musicOn, sound: soundOn } = rideHud.getSnapshot();
      music.setVolume(levels.music);
      sound.setLevels(levels);
      if (!musicOn && levels.music) music.toggle();
      else music.resume();
      if (!soundOn && (levels.surf || levels.effects)) {
        sound.setEnabled(true);
        rideHud.setSound(true);
      }
      sound.resume();
      return;
    }
    if (down && code !== "Music") music.resume();
    if (down && code !== "Sound") sound.resume();
    if (down && starts.some((s) => s.id === code)) {
      if (!boss.state) locateStart(code, 0, 0);
      return;
    }
    if (
      down &&
      (code === "KeyV" || code === "Weapon:gun" || code === "Weapon:trident")
    ) {
      const current = rideHud.getSnapshot().weapon;
      rideHud.setWeapon(
        code === "KeyV"
          ? current === "gun"
            ? "trident"
            : "gun"
          : code === "Weapon:gun"
            ? "gun"
            : "trident",
      );
      previewUntil = ride.elapsed + 5;
      return;
    }
    if (down && code === "KeyN") {
      if (!boss.state)
        locateStart(rideHud.getSnapshot().north ? "AAPL" : "snowline", 0, 0);
      return;
    }
    if (down && code === "Peaceful") {
      peaceful = !peaceful;
      if (peaceful) {
        if (boss.path.mounted) ride.air = Math.max(0, boss.path.height / unit);
        boss.reset();
        foley.reset();
        settle();
      }
      return;
    }
    if (down && activities[code]) {
      if (canRest() || quiet.mode) {
        settle();
        quiet.toggle(activities[code]);
      }
      return;
    }
    if (
      down &&
      quiet.mode &&
      (code === "Stand" ||
        ["KeyW", "ArrowUp", "KeyS", "ArrowDown", "Space"].includes(code) ||
        (quiet.mode === "cruise" &&
          ["KeyA", "KeyD", "ArrowLeft", "ArrowRight"].includes(code)))
    )
      quiet.stop();
    if (
      (peaceful || quiet.mode) &&
      ["Storm", "KeyK", "KeyF", "KeyQ", "KeyE", "Harpoon"].includes(code)
    )
      return;
    if (down && code === "Storm") {
      climate.preview();
      return;
    }
    if (down && code === "KeyK") {
      tide.reset();
      if (boss.near) return;
      // The arena starts a fresh simulation clock. Discard open-water timers
      // so old courses and trick messages cannot mask combat instructions.
      launchCrest = undefined;
      transferUntil = -Infinity;
      previewUntil = -1;
      special = undefined;
      trigger = false;
      slalom.reset();
      coast.reset();
      courses.reset();
      rails.reset();
      ride = newRide(0, 0, 0, ride.boardId);
      quiet.reset();
      kite.reset();
      stunts.reset();
      boss.enter(ride);
      pod.reset();
      foley.reset();
      land = undefined;
      beach = phase = gait = walkPace = carry = remountTurn = 0;
      groundPose.drive = groundPose.velocity = 0;
      pressure = previousRise = 0;
      pop = skill = activate = false;
      castOnLand(false);
      powers.enterArena();
      tricks.reset(0);
      water.reset();
      air.reset();
      rideHud.endChain();
      status("Surfing");
      return;
    }
    if (code === "KeyG" || code === "KeyX") {
      if (down && boss.near && !boss.path.mounted && !quiet.mode && !peaceful)
        special = code === "KeyG" ? "heavy" : "ultimate";
      return;
    }
    if (code === "KeyF" || code === "Harpoon") {
      if (down && boss.near) {
        keys.add(code);
        trigger = true;
      } else keys.delete(code);
      return;
    }
    if (code === "KeyQ") {
      if (down && !land && !boss.path.mounted) skill = true;
      return;
    }
    if (down && code.startsWith("Board:")) {
      const board = findBoard(code.slice(6));
      if (board.id === "abyss" && !rideHud.getSnapshot().trophy) return;
      ride.boardId = board.id;
      rideHud.setBoard(board.id);
      model.setBoard(board.id).traverseVisible(shade);
      return;
    }
    if (code === "KeyE") {
      if (down && !land && !boss.path.mounted && powers.stored) activate = true;
      return;
    }
    if (code === "Music") {
      if (down) music.toggle();
      return;
    }

    if (code === "Sound") {
      if (down) {
        const enabled = !rideHud.getSnapshot().sound;
        rideHud.setSound(enabled);
        sound.setEnabled(enabled);
        if (enabled) sound.resume();
      }
      return;
    }

    if (down) keys.add(code);
    else {
      if (code === "Space" && keys.has(code)) {
        if (!land && !beach && !boss.path.mounted && powers.active !== "Dive")
          releaseJump(ride);
        pop = true;
      }
      keys.delete(code);
    }
  }
  function update(
    dt: number,
    streets: ReturnType<typeof streetWalk>,
    reduced = false,
  ) {
    const fight = boss.state;
    const weather = climate.update(
      peaceful || quiet.mode ? 0 : dt,
      ride.heading,
      reduced,
      fight?.hearts ? fight.hp : 0,
    );
    // Shelter steering from gusts, while waves can still lift the board.
    const exposed = T.MathUtils.smoothstep(
      Math.hypot(ride.x * unit - den.x, ride.z * unit - den.z),
      21,
      30,
    );
    let tipDistance = Infinity;
    if (weather.strength > 0 && exposed < 1) {
      for (const tip of rampTips) {
        tipDistance = Math.min(
          tipDistance,
          Math.hypot(
            ride.x * unit - den.x - tip.x,
            ride.z * unit - den.z - tip.z,
          ),
        );
      }
    }
    if (weather.strength > 0) {
      for (const lip of kickers)
        tipDistance = Math.min(
          tipDistance,
          Math.hypot(ride.x * unit - lip.x, ride.z * unit - lip.z),
        );
    }
    // One factor drives geometry, collision samples, wake and launch forecasts.
    water.weather(
      weather.strength,
      weather.flash,
      swellScale(
        weather.strength,
        weather.darkness * (1 - exposed),
        tipDistance,
        weather.time,
      ) *
        (1 - 0.48 * quiet.sit - 0.32 * quiet.paddle - 0.16 * quiet.cruise),
      weather.darkness,
    );
    rideHud.setStorm(weather.active);
    if (hitStop > 0) {
      hitStop = Math.max(0, hitStop - dt);
      dt *= 0.22;
    }
    carry += Math.min(0.09, dt) * (reduced ? 1 : 1 - 0.37 * stunts.slow);
    const drive = keys.has("KeyW") || keys.has("ArrowUp"),
      reverse = keys.has("KeyS") || keys.has("ArrowDown");
    const steer =
      Number(keys.has("KeyA") || keys.has("ArrowLeft")) -
      Number(keys.has("KeyD") || keys.has("ArrowRight"));
    const fast = keys.has("ShiftLeft") || keys.has("ShiftRight");
    const sprint =
      fast &&
      drive &&
      !reverse &&
      !quiet.mode &&
      !boss.path.mounted &&
      !land &&
      powers.active !== "Dive";
    const tick = 1 / 60;
    let impact = 0,
      shotThisFrame = false,
      castThisFrame = false;
    const weapon = rideHud.getSnapshot().weapon;
    while (carry >= tick) {
      carry -= tick;
      const x = ride.x * unit,
        z = ride.z * unit;
      beach = T.MathUtils.clamp(
        beach + (land ? tick / 0.74 : -tick / 0.5),
        0,
        1,
      );
      const wasAirborne = ride.air > 0;
      kite.tick(
        ride,
        x,
        z,
        !land &&
          !beach &&
          !quiet.mode &&
          !boss.near &&
          !powers.active &&
          !powers.skillId &&
          !ride.recovery,
        tick,
      );
      const previousArm = stunts.armHeight;
      const beforeGate = stunts.gatesPassed;
      const lastAlong = stunts.along;
      const lastAge = stunts.time,
        lastFlight = stunts.flight;
      const stunt = stunts.tick(
        ride,
        x,
        z,
        tick,
        !land &&
          !boss.near &&
          !quiet.mode &&
          (!kite.equipped || stunts.site?.kind === "heli") &&
          !powers.active &&
          (!peaceful || !!stunts.site),
        drive,
        pop,
        rideHud.getSnapshot().automatic,
        water.barrel.cover,
        isRing(stunts.site?.kind)
          ? water.sample(ride.x, ride.z, ride.elapsed).height * unit
          : 0,
        reduced,
      );
      if (stunts.gatesPassed > beforeGate) sound.cue("pickup", 0.58);
      const crossed = (t: number) => lastAge < t && stunts.time >= t;
      const passed = (z: number) => lastAlong < z && stunts.along >= z;
      if (stunts.site) {
        switch (stunts.site.kind) {
          case "plane":
            if (lastFlight < 0.36 && stunts.flight >= 0.36)
              sound.cue("flyby", 0.76, 1);
            break;
          case "heli":
            if (crossed(0.09)) sound.cue("rotor", 0.72);
            break;
          case "lava":
            if (passed(10.6)) sound.cue("ignition", 0.59, -0.43);
            break;
          case "escape":
            if (passed(3.5)) sound.cue("slam", 0.64);
            break;
          case "monster":
            if (passed(5.2)) sound.cue("crash", 0.7);
            break;
          case "fire":
            if (passed(14.3)) sound.cue("ignition", 0.59, 0.18);
            break;
          case "double":
            if (passed(16)) sound.cue("splash", 0.42, 0.58);
            if (passed(18.8)) sound.cue("spin", 0.46, -0.46);
            break;
        }
      }
      if (!previousArm && stunts.armHeight) sound.cue("grind", 0.72);
      if (
        stunts.site?.kind === "escape" &&
        lastFlight < 0.91 &&
        stunts.flight >= 0.91
      )
        sound.cue("slam", 0.8);
      if (
        stunts.site &&
        stunts.flight > 0 &&
        ride.air &&
        !kite.active &&
        !stunts.grinding
      ) {
        // Keep a small amount of actual air control during assisted rotations.
        // A held grab tightens the turn, changing the angle of water contact.
        const input = keys.has("Space") ? 1.18 : 0.72;
        if (air.move) ride.heading += tick * steer * input * 0.32;
      }
      if (
        stunts.site?.kind === "heli" &&
        kite.active &&
        ride.air &&
        stunts.flight > 1.54
      ) {
        ride.heading += tick * 0.38 * steer * kite.mix;
      }
      if (stunt === "deploy") {
        kite.deploy(ride);
        air.reset();
        sound.cue("takeoff", 0.85);
      }
      if (stunts.grinding && lastFlight < wing.catch) sound.cue("grind", 0.85);
      if (stunt === "air") {
        sound.cue("takeoff", 1);
        tricks.reset(ride.elapsed);
        air.reset();
      }
      if (stunt === "carry") {
        pop = false;
        continue;
      }
      let event: RideEvent | undefined;
      if (tide.diving) {
        ride.elapsed += tick;
        powers.advance(ride, tick, 0, navigable);
      } else if (quiet.update(ride, tick, steer, navigable, limits, fast)) {
        // No automatic takeoffs or power spawns while drifting or cruising.
      } else if (boss.path.mounted) {
        ride.elapsed += tick;
        boss.rideRail(ride, tick, steer, drive, pop);
        powers.advance(ride, tick, steer, navigable);
        if (keys.has("Space")) ride.jumpInputConsumed = true;
      } else if (land) {
        ride.elapsed += tick;
        const input = Number(drive) - Number(reverse);
        const walk = T.MathUtils.smoothstep(beach, 0.47, 1);
        const stepScale = 1 - 0.49 * Math.abs(groundPose.forward);
        const target =
          (input > 0 ? (fast ? runSpeed : walkSpeed) : input * 1.2) * stepScale;
        walkPace = approachSpeed(walkPace, target, tick);
        ride.lean +=
          (steer * (0.16 + 0.28 * running(gait)) - ride.lean) *
          (1 - Math.exp(-tick * 8));
        ride.heading += steer * tick * (2.25 + 0.38 * running(gait));
        const distance = walkPace * tick * (0.25 + 0.75 * walk) * shoreScale;
        const movement =
          Math.abs(walkPace) > 0.04 &&
          streets.move(
            land,
            x,
            siteUnit(land) * shoreHeight(shoreFraction(land, x, z)),
            z,
            Math.sin(ride.heading) * distance,
            Math.cos(ride.heading) * distance,
          );
        const travelled = movement ? movement.length() / shoreScale : 0;
        const actual = travelled / Math.max(tick, 0.00001);
        const velocity = Math.sign(walkPace) * actual;
        groundPose.drive = weightShift(
          groundPose.drive,
          groundPose.velocity,
          velocity,
          tick,
        );
        groundPose.velocity = velocity;
        const cadence = actual / stepScale;
        const stride =
          walk *
          (Math.min(1, cadence / walkSpeed) +
            0.15 * T.MathUtils.smoothstep(cadence, walkSpeed, runSpeed));
        gait += (stride - gait) * (1 - Math.exp(-tick * 16));
        ride.speed = actual * (3.4 / walkSpeed);
        // Pivot with alternating short steps. Walk and turn share a phase
        // so a change of direction cannot restart the passing leg.
        const pivot =
          walk * steer * (1 - T.MathUtils.smoothstep(actual, 0.05, 0.52));
        groundPose.pivot +=
          (pivot - groundPose.pivot) * (1 - Math.exp(-tick * 15));
        if (Math.abs(pivot) > 0.1) phase += tick * 7.2 * Math.abs(pivot);
        if (movement && travelled > 0) {
          ride.x += movement.x / unit;
          ride.z += movement.z / unit;
          const dir = Math.sign(walkPace);
          phase +=
            (dir * walk * travelled) /
            (stepScale * Math.max(0.16, reachAt(gait)));
          if (walk > 0.85 && actual > 0.25)
            foley.walk(phase - dir * landingPhase(running(gait)));
        }
      } else {
        // More bite as the rail sets. Keep the first few degrees gentle
        // for small course corrections through the island channels.
        const grip = 1 + 0.26 * Math.abs(ride.lean) + 0.12 * ride.compression;
        // Leave the top of the speed range for boosts and wave momentum.
        if (sprint && !ride.air && !ride.recovery && ride.speed < 14)
          ride.speed = Math.min(14, ride.speed + tick * 4);
        // The earned burst adds drive while the player is pumping.
        // Airborne momentum and release-to-coast behavior stay unchanged.
        if (
          drive &&
          !ride.air &&
          !ride.recovery &&
          rideHud.boosting(ride.elapsed)
        )
          ride.speed = Math.min(17, ride.speed + tick * 4.5);
        const used =
          skill && powers.skill(ride, navigable, water.barrel.cover > 0.05);
        skill = false;
        if (
          used ||
          (activate &&
            powers.activate(ride, navigable, water.barrel.cover > 0.05))
        ) {
          boss.shoot(ride, used ? undefined : powers.active);
          tricks.reset(ride.elapsed);
          sound.cue("power", 1);
        }
        activate = false;
        const gliding =
          powers.active === "Glide" || powers.skillId === "aurora";
        powers.advance(ride, tick, steer, navigable);
        const grounded = !ride.air;
        const hud = rideHud.getSnapshot();
        const charge = ride.charge;
        if (reverse && !ride.air)
          ride.speed = Math.max(2.2, ride.speed - tick * 11);
        if (
          grounded &&
          drive &&
          !reverse &&
          !ride.recovery &&
          weather.gust > 0
        ) {
          const wind =
            0.81 * Math.sin(ride.heading) - 0.586 * Math.cos(ride.heading);
          ride.speed = T.MathUtils.clamp(
            ride.speed + tick * weather.gust * exposed * wind * 2.1,
            2.2,
            17,
          );
        }
        const manual = keys.has("Space") || pop;
        if (
          grounded &&
          drive &&
          !reverse &&
          !ride.recovery &&
          water.barrel.exitBoost
        )
          ride.speed = Math.min(
            17,
            ride.speed + tick * 5 * water.barrel.exitBoost,
          );
        // Inside the tube the trailing hand helps keep pace with the lip.
        if (grounded && water.barrel.cover > 0 && ride.speed > 8)
          ride.speed -= tick * 1.25 * water.barrel.cover;
        // The guard pulls the rails level as the board drops toward contact.
        const protectedLanding =
          powers.skillId === "compass" && ride.vertical < 0 && ride.air < 0.6;
        if (protectedLanding)
          ride.spin = Math.round(ride.spin / Math.PI) * Math.PI;
        if (!grounded && tricks.move && manual) tricks.reset(ride.elapsed);
        if (kite.active && drive && grounded)
          ride.speed = Math.min(15, ride.speed + tick * 3);
        kite.fly(ride, tick, steer, keys.has("Space"));
        event = step(
          ride,
          tick,
          drive,
          !grounded &&
            (kite.active ||
              kite.releasedAirborne ||
              tricks.move ||
              gliding ||
              air.move ||
              protectedLanding)
            ? 0
            : steer,
          !beach &&
            powers.active !== "Dive" &&
            keys.has("Space") &&
            (!kite.active || grounded),
          !beach && powers.active !== "Dive" && pop,
          water.sample,
          powers.skillId === "manta" ? grip * 1.55 : grip,
          kite.active ? 6 : 10,
        );
        if (
          grounded &&
          kite.launch(
            ride,
            drive && hud.automatic && !manual && !peaceful,
            steer,
            charge,
          )
        ) {
          air.reset();
          tricks.reset(ride.elapsed);
          sound.cue("spin");
        }
        let crownFlight: number | undefined;
        const lane = powers.active !== "Dive" && rampAt(x, z, 14);
        if (
          lane ||
          (powers.active !== "Dive" && rampAt(ride.x * unit, ride.z * unit))
        ) {
          const airborne = !!ride.air;
          if (
            slide(
              ride,
              x,
              z,
              project(ride.x, ride.z, ride.elapsed).height * unit,
              grounded,
            )
          ) {
            tricks.reset(ride.elapsed);
            if (lane && ride.vertical > 0) {
              courses.launch(lane);
              if (lane.style === "rocket") sound.cue("ignition");
              if (lane.style === "neon") sound.cue("power", 0.9);
              if (lane.style === "wreck") {
                if (
                  !peaceful &&
                  !rampAt(ride.x * unit, ride.z * unit) &&
                  ride.x * unit <= lane.x
                )
                  crownFlight = boss.launchCrown(
                    ride,
                    project(ride.x, ride.z, ride.elapsed).height * unit,
                  );
                sound.cue("impact", 0.5);
              }
            }
          }
          if (airborne && !ride.air) {
            air.reset();
            tricks.reset(ride.elapsed);
            sound.cue("grind", 0.7);
          }
        }
        const openFace =
          !stunts.site &&
          !kite.active &&
          drive &&
          !reverse &&
          !manual &&
          !beach &&
          !lane &&
          !boss.near &&
          !quiet.mode &&
          !peaceful &&
          hud.automatic &&
          !powers.active &&
          !water.barrel.approaching &&
          water.barrel.cover < 0.03;
        if (openFace)
          rails.tick(
            ride,
            steer,
            Math.abs(ride.lean) > 0.5
              ? water.sample(ride.x, ride.z, ride.elapsed)
              : undefined,
            event,
            true,
          );
        else rails.reset();
        if (
          !kite.active &&
          !stunts.site &&
          grounded &&
          !event &&
          !lane &&
          !rails.blocking(ride.elapsed)
        ) {
          tricks.update(
            ride,
            drive &&
              !peaceful &&
              powers.active !== "Dive" &&
              hud.automatic &&
              !boss.near &&
              !coast.hint &&
              !pod.hint &&
              !rampAt(x, z, 44),
            manual || beach > 0,
            water.barrel.cover > 0.03 || water.barrel.approaching,
            water.sample,
            navigable,
          );
        } else if (event) tricks.land(ride.elapsed);
        if (grounded && ride.air) {
          // A loaded, deliberate trick pop gets enough lift to rotate on a
          // small swell. Short releases still need a steep ramp.
          if (powers.skillId === "compass" && pop)
            ride.vertical = Math.max(ride.vertical, 9);
          if (hud.automatic && pop && charge >= 0.8 && ride.speed > 4)
            ride.vertical = Math.max(
              ride.vertical,
              5.8 * findBoard(ride.boardId).handling.lift,
            );
          // Redirect a charged pop up the approaching wall. Limit the steep
          // lip's inherited vertical speed to avoid launching out of the den.
          if (!crownFlight && pop && boss.launchWindow)
            ride.vertical = T.MathUtils.clamp(
              ride.vertical,
              7 + 5.8 * charge,
              13.5,
            );
          sound.cue("takeoff", ride.vertical / 7);
        }
        if (ride.air && !gliding && !kite.active && !kite.releasedAirborne) {
          const spinning = air.move;
          air.update(
            ride,
            project,
            hud.automatic && stunts.site && stunts.flight >= 0
              ? (
                  {
                    plane: stunts.flight > 1.3 ? "Alley-oop" : undefined,
                    fire: "Backflip",
                    lava: "Rodeo flip",
                    ring: "Method air",
                    twin: "Alley-oop",
                    floater: "Method air",
                    rebound: stunts.secondWave ? "Backflip" : "Method air",
                    monster: "Backflip",
                    escape: "Method air",
                    neon: "Cork 540",
                    heli: "Rodeo flip",
                    double: undefined,
                  } as const
                )[stunts.site.kind]
              : powers.skillId === "vector"
                ? "Rodeo flip"
                : hud.automatic &&
                    grounded &&
                    pop &&
                    charge > 0.72 &&
                    Math.abs(ride.lean) > 0.38 &&
                    !lane &&
                    !boss.near
                  ? "Alley-oop"
                  : undefined,
            hud.automatic &&
              !stunts.site &&
              tricks.move !== "Straight air" &&
              (ride.vertical > 0 || tricks.move === "Air grab"),
            stunts.site?.kind === "heli" ? 1.54 : crownFlight,
          );
          if (!spinning && air.move) sound.cue("spin");
        }
        if (
          powers.collect(
            ride,
            navigable,
            !stunts.site &&
              !kite.active &&
              !peaceful &&
              hud.pickups &&
              !inTideLane(x, z) &&
              !boss.state,
          )
        )
          sound.cue("pickup", 0.92);
      }
      if (!land) {
        if (ice.collide(ride, event) || coast.block(ride, event)) {
          air.reset();
          tricks.reset(ride.elapsed);
          event = undefined;
          impact = 0.6;
          sound.cue("splash", 0.5);
        }
        const mounted = boss.path.mounted;
        boss.follow(ride, steer, tick);
        const surfaceY = boss.near
          ? water.heightAt(ride.x * unit, ride.z * unit)
          : 0;
        if (!peaceful && !quiet.mode)
          boss.update(ride, powers, drive, surfaceY);
        if (
          special &&
          powers.active !== "Dive" &&
          boss.special(ride, surfaceY, weapon, special)
        ) {
          castThisFrame = true;
          hitStop = reduced ? 0 : special === "ultimate" ? 0.065 : 0.04;
          sound.cue(
            special === "ultimate"
              ? "ultimate"
              : weapon === "gun"
                ? "depthCharge"
                : "tidalGuard",
          );
        }
        special = undefined;
        if (
          powers.active !== "Dive" &&
          (trigger || keys.has("KeyF") || keys.has("Harpoon")) &&
          boss.fire(ride, surfaceY, weapon)
        ) {
          shotThisFrame = true;
          sound.cue(weapon === "gun" ? "harpoon" : "trident");
        }
        trigger = false;
        if (!boss.near || boss.path.mounted) keys.delete("Harpoon");
        water.material.uniforms.attack.value.copy(boss.water);
        water.material.uniforms.lair.value.set(den.x, den.z, Number(boss.near));
        water.syncSlam(ride.elapsed);
        const fight = boss.state;
        if (
          powers.collectArena(
            ride,
            !!fight?.hp && !!fight.hearts,
            !boss.path.mounted,
          )
        )
          sound.cue("pickup", 0.92);
        if (!mounted && boss.path.mounted) {
          tricks.reset(ride.elapsed);
          air.reset();
          event = undefined;
          if (boss.path.across && !reduced) hitStop = 0.045;
          sound.cue(boss.path.across ? "impact" : "grind", 0.9);
        }
      }
      const beneath = tide.diving;
      const burst = tide.update(
        ride,
        tick,
        steer,
        reverse,
        !land &&
          !quiet.mode &&
          !boss.state &&
          !kite.active &&
          powers.active !== "Dive",
        drive,
      );
      if (!beneath && tide.diving) sound.cue("splash", 1);
      if (burst) {
        sound.cue(burst === "launch" ? "takeoff" : "splash", 1);
        if (burst === "launch" && rideHud.getSnapshot().automatic)
          air.update(ride, project, "Method air", true, 0);
      }
      if (!wasAirborne && ride.air) launchCrest = transferCrest(ride);
      pop = false;
      ride.x = T.MathUtils.clamp(
        ride.x,
        (limits.minX - 5) / unit,
        (limits.maxX + 5) / unit,
      );
      ride.z = T.MathUtils.clamp(
        ride.z,
        (limits.minZ - 5) / unit,
        (limits.maxZ + 5) / unit,
      );
      if (!land && powers.active !== "Dive") {
        scenery.steerClear(ride, unit);
        if (ride.air > 0) {
          const wx = ride.x * unit,
            wz = ride.z * unit;
          const vault = opening(wx, wz);
          if (vault > 0) {
            const ceiling = Math.abs(wx - passage.x) < 6 ? 2.12 : 2.96;
            const limit = Math.max(
              0.12,
              (ceiling - water.heightAt(wx, wz)) / unit,
            );
            if (ride.air > limit) {
              ride.air += (limit - ride.air) * vault;
              ride.vertical = Math.min(0, ride.vertical);
            }
          }
        }
        avoidCaldera(ride, unit);
      }
      const next = locate(ride.x * unit, ride.z * unit);
      if (next !== land && (!next || ride.air < 0.08)) {
        // Stepping backward into the sea must carry you away from shore.
        remountTurn = !next && reverse && !drive ? Math.PI : 0;
        ride.heading += remountTurn;
        quiet.reset();
        land = next;
        rails.reset();
        ride.touchAt = ride.evadeAt = -10;
        ride.pumpLoad = ride.rail = 0;
        if (land) shoreScale = pedestrianScale(land);
        powers.beach(ride.elapsed);
        air.reset();
        tricks.reset(ride.elapsed);
        castOnLand(!!land);
        ride.recovery = ride.vertical = 0;
        ride.turn = ride.lastArc = ride.direction = 0;
        ride.grab = false;
        ride.jumpInputConsumed = keys.has("Space");
        pressure = previousRise = 0;
        if (land) {
          rideHud.endChain();
          sound.cue("splash", 0.42);
          phase = Math.PI / 2;
          gait = walkPace = 0;
        }
        ride.air = ride.spin = ride.charge = ride.compression = 0;
        ride.switchStance = false;
        ride.speed = 3.4;
        status(land ? "On foot · " + land.company.name : "Surfing");
      } else if (event && !land) {
        // Contact with the beach takes priority over a same-tick water trick.
        if (
          event.kind === "landing" &&
          launchCrest !== undefined &&
          !boss.near &&
          !peaceful
        ) {
          const landing = transferCrest(ride);
          if (landing !== undefined && Math.abs(landing - launchCrest) === 1) {
            transferUntil = ride.elapsed + 1.8;
            ride.speed = Math.min(17, ride.speed + 3);
          }
        }
        if (event.kind === "landing")
          ride.landedAir =
            !!air.move ||
            !!kite.landing ||
            event.grab ||
            Math.abs(event.halfTurns) > 0;
        rideHud.record(
          event,
          ride.elapsed,
          air.move ?? (event.kind === "landing" ? kite.landing : undefined),
        );
        air.reset();
        if (event.kind === "cutback") sound.cue("cutback", ride.speed / 13);
        else {
          impact = event.kind === "wipeout" ? 1 : ride.compression;
          sound.cue(event.kind === "wipeout" ? "crash" : "splash", impact);
          if (event.kind === "landing" && rideHud.getSnapshot().combo >= 2)
            sound.cue("combo", rideHud.getSnapshot().combo);
        }
      }
    }
    const x = ride.x * unit,
      z = ride.z * unit,
      w = surface(ride.x, ride.z, ride.elapsed);
    const ridingArm = boss.path.mounted;
    const style = rails.pose(ride.elapsed);
    const flowing =
      !land &&
      !beach &&
      !ride.recovery &&
      !ridingArm &&
      !quiet.mode &&
      !ride.air &&
      !boss.near &&
      powers.active !== "Dive";
    const turnAccent = flowing ? style.turn : 0;
    ride.sprayKick = flowing ? style.spray : 0;
    const previousBoost = water.barrel.exitBoost;
    const ramp =
      !land && !ride.air && powers.active !== "Dive"
        ? iceSurface(x, z, water.heightAt(x, z))
        : undefined;
    const depth = water.update(
      ride,
      !!land ||
        !!ramp ||
        ridingArm ||
        tide.diving ||
        powers.active === "Dive" ||
        !!quiet.mode,
      dt,
      impact,
      kite.active ||
        insideCoast(x, z) ||
        Math.hypot(x - maelstrom.x, z - maelstrom.z - 16) < 18 ||
        !!boss.state ||
        (peaceful && !stunts.site) ||
        !!rampAt(x, z, 44),
      stunts,
      reduced,
    );
    const encounter = !!boss.state || ridingArm;
    if (z < -thaw + 40 && !mountains) {
      mountains = polarTerrain(islands);
      water.group.add(mountains);
    }
    if (mountains) mountains.visible = z < -thaw + 40;
    ice.update(x, z, ride.elapsed);
    jumps.update(x, z, ride.elapsed);
    const active =
      !inTideLane(x, z) &&
      !stunts.site &&
      !land &&
      !encounter &&
      !peaceful &&
      !quiet.mode &&
      powers.active !== "Dive" &&
      !ride.recovery;
    if (courses.update(ride, active, water.heightAt)) sound.cue("power", 0.8);
    whale(
      ride.elapsed,
      x,
      z,
      ride.heading,
      active &&
        !pod.hint &&
        polarWeight(x, z) < 0.1 &&
        weather.strength < 0.36 &&
        water.barrel.cover < 0.05,
    );
    const coastalWin = coast.update(x, z, ride.speed, ride.elapsed, active);
    if (
      pod.update(
        ride,
        !!stunts.site ||
          !!land ||
          encounter ||
          weather.strength > 0.35 ||
          water.barrel.cover > 0.2,
        quiet.sit > 0.9,
        active,
      )
    )
      sound.cue("splash", 0.58);
    if (
      slalom.update(
        x,
        z,
        ride.heading,
        ride.elapsed,
        active && !coast.hint && !pod.hint && !inRun(x, z, 1.5),
        water.heightAt,
        ride.charge,
        ride.speed * unit,
      )
    ) {
      ride.speed = Math.min(17, ride.speed + 2.4);
      if (slalom.complete) sound.cue("combo", 0.82);
      else sound.cue("pickup", 0.48);
    }
    rideHud.setKite(kite.equipped);
    rideHud.setNorth(polarWeight(x, z) >= 0.5);
    if (!previousBoost && water.barrel.exitBoost) sound.cue("power", 0.7);
    if (coastalWin || pod.reward) {
      ride.speed = Math.min(17, ride.speed + 3.5);
      sound.cue("combo", 1.1);
    }
    const armed =
      (boss.near || ride.elapsed < previewUntil) &&
      !land &&
      !quiet.mode &&
      !ridingArm &&
      !ride.recovery &&
      powers.active !== "Dive";
    const grip = gear.update(
      weapon,
      armed,
      ride.elapsed,
      dt,
      shotThisFrame || castThisFrame,
    );

    if (boss.state?.hp === 0 && rideHud.getSnapshot().boss?.hp !== 0)
      climate.calm();
    rideHud.relaxation(
      quiet.mode,
      peaceful,
      quiet.cruise < 0.01 && water.material.uniforms.warm.value > 0.86,
      canRest(),
    );
    rideHud.encounter(boss.state, ridingArm);
    rideHud.ability(powers.skillId, powers.cooldown(ride.elapsed));
    const { cover, side } = water.barrel;
    moonlight.value = water.material.uniforms.night.value;
    rideHud.tube(
      ride.elapsed,
      dt,
      cover,
      !land &&
        !ride.recovery &&
        !ride.air &&
        ride.speed > 3 &&
        !water.barrel.exitBoost,
    );
    const barrelBoost =
      water.barrel.exitBoost > 0 && drive && !reverse && !ride.air;
    const setCue =
      water.barrel.big &&
      water.barrel.approaching &&
      cover < 0.1 &&
      !ride.air &&
      !ride.recovery;
    // Give a bearing before the ramp itself clears the ocean haze.
    const aheadRamp =
      !land && !ride.air && !quiet.mode && !ride.recovery && rampAt(x, z, 42);
    const aligned =
      aheadRamp &&
      Math.sin(ride.heading) * aheadRamp.dx +
        Math.cos(ride.heading) * aheadRamp.dz >
        0.94;
    const distance = aligned
      ? Math.ceil(Math.hypot(aheadRamp.x - x, aheadRamp.z - z) / unit / 5) * 5
      : 0;
    const hint =
      aligned && distance > 0 && !encounter
        ? aheadRamp.name + " \u00b7 " + distance + " m"
        : undefined;
    const approachSite =
      !land &&
      !peaceful &&
      !quiet.mode &&
      !stunts.site &&
      !boss.near &&
      !kite.equipped &&
      !powers.active
        ? stuntSites.find(
            (p) =>
              p.z - z > 1.55 &&
              p.z - z < 13 &&
              Math.abs(x - p.x) < 3.4 &&
              Math.cos(ride.heading) > 0.81,
          )
        : undefined;
    const entryHint =
      approachSite &&
      (approachSite.kind === "heli"
        ? "Skyhook · Ride under the skid"
        : approachSite.name + " · Follow the arrow");
    rideHud.setMove(
      tide.hint ??
        (stunts.impact > 0.94 ? stunts.grade : stunts.hint) ??
        kite.label ??
        entryHint ??
        (active && ride.elapsed < transferUntil
          ? "Wave transfer"
          : undefined) ??
        courses.hint ??
        ramp?.a.name ??
        (water.barrel.deep
          ? water.barrel.exitBoost
            ? "Deep barrel boost"
            : "Deep barrel"
          : undefined) ??
        coast.hint ??
        pod.hint ??
        // Keep the finish visible even if a wave launches the board on gate four.
        (slalom.complete ? slalom.hint : undefined) ??
        air.move ??
        (flowing && style.label ? style.label : undefined) ??
        (!ride.air && (cover < 0.1 || slalom.finalApproach)
          ? slalom.hint
          : undefined) ??
        hint ??
        tricks.move ??
        (water.barrel.exitBoost && !ride.air
          ? barrelBoost
            ? "Barrel boost"
            : "Barrel ride"
          : setCue
            ? "Big set incoming"
            : ""),
    );
    rideHud.power(
      powers.stored,
      powers.active,
      powers.seconds(ride.elapsed),
      powers.blocked(ride.elapsed),
    );
    // Slide over crumbling foam with a light nose and weight forward.
    const float = Math.max(stunts.floater, tricks.floatPose(ride.elapsed));
    // Sample both ends of the hull. The depth falloff matters as much
    // as wave slope where the nose is already in the shallows.
    const pace = T.MathUtils.smoothstep(ride.speed, 2.2, 13);
    const slam = water.slamAt(x, z);
    const rise =
      slam.heightRate +
      ride.speed *
        unit *
        (slam.dx * Math.sin(ride.heading) + slam.dz * Math.cos(ride.heading)) +
      depth *
        water.amplitude *
        (w.heightRate +
          ride.speed *
            (w.dx * Math.sin(ride.heading) + w.dz * Math.cos(ride.heading)));
    const relativeSpeed = ride.air ? ride.vertical - rise / unit : 0;
    const brace = landingBrace(ride.air, relativeSpeed);
    // Set the rail parallel to the incoming face before the fins bite.
    // Fade the aerial pitch at both ends, including very short hops.
    const freeAir = T.MathUtils.smoothstep(ride.air, 0, 0.4);
    const contact = land ? 0 : 1 - freeAir;
    const alignment = contact + 0.68 * brace * freeAir;
    const yaw =
      boardYaw(ride) +
      0.34 * stunts.floater +
      turnAccent +
      float *
        0.21 *
        (w.swellX * Math.cos(ride.heading) -
          w.swellZ * Math.sin(ride.heading)) +
      ride.lean * (0.09 + 0.11 * pace) * contact;
    const dx = Math.sin(yaw),
      dz = Math.cos(yaw);
    const at = water.heightAt;
    const ahead = at(x + dx * 0.34, z + dz * 0.34),
      behind = at(x - dx * 0.34, z - dz * 0.34);
    const left = at(x + dz * 0.14, z - dx * 0.14),
      right = at(x - dz * 0.14, z + dx * 0.14);
    const waterline = depth * water.amplitude * w.height + slam.height;
    const bank =
      (ride.lean * 0.58 + ride.rail * 0.42) *
      (ride.switchStance ? -1 : 1) *
      (0.24 + 0.19 * pace);
    const fraction = land ? shoreFraction(land, x, z) : 1;
    let height = land
      ? streets.floor(land, x, siteUnit(land) * shoreHeight(fraction), z)
      : Math.max(waterline, (ahead + behind) / 2 - 0.018) -
        0.013 +
        0.026 * Math.abs(bank) +
        ride.air * unit;
    const size = T.MathUtils.lerp(
      unit,
      shoreScale,
      T.MathUtils.smoothstep(beach, 0, 1),
    );
    model.root.scale.setScalar(size);
    water.footShade.set(x, z, land ? size : 0, beach);
    if (ridingArm)
      height = T.MathUtils.lerp(
        height,
        Math.max(height, boss.path.height),
        boss.path.blend,
      );
    height += stunts.armHeight;

    if (ramp) height = ramp.y + 0.012;
    const dive = Math.max(tide.dive, powers.dive(ride.elapsed));
    height = T.MathUtils.lerp(height, -3.8, dive);
    showPowers(powers, ride, height, at, !!land || !!quiet.mode);
    model.root.position.set(x, height, z);
    model.root.rotation.set(
      -Math.atan2(ahead - behind, 0.68) * alignment -
        (tricks.move === "Foam climb" ? 0.28 : 0.088) * float -
        (flowing ? 0.18 * style.lift : 0) -
        0.04 * pace * contact * (ride.switchStance ? -1 : 1) -
        0.12 *
          Math.tanh(ride.vertical) *
          freeAir *
          (1 - brace) *
          Math.cos(yaw - ride.heading),
      yaw - remountTurn * T.MathUtils.smoothstep(beach, 0, 1),
      Math.atan2(left - right, 0.28) * alignment -
        bank * contact -
        powers.glideBank * 0.48,
      "YXZ",
    );
    if (ramp) {
      const a = ramp.a,
        grade = slope(a);
      model.root.rotation.x = -Math.atan(grade * (dx * a.dx + dz * a.dz));
      model.root.rotation.z = Math.atan(grade * (dz * a.dx - dx * a.dz)) - bank;
    }
    if (ridingArm)
      model.root.rotation.x = T.MathUtils.lerp(
        model.root.rotation.x,
        boss.path.tilt,
        boss.path.blend,
      );
    const acceleration = (rise - previousRise) / Math.max(1 / 120, dt);
    previousRise = rise;
    // Compress into the bottom turn and extend up the face as the board rises.
    const railLoad =
      Math.abs(ride.lean) *
      (0.22 - 0.17 * T.MathUtils.smoothstep(rise, 0, 0.85));
    const load =
      contact *
      T.MathUtils.clamp(
        acceleration * 0.23 + railLoad + 0.09 * w.crest,
        -0.1,
        0.34,
      );
    pressure = T.MathUtils.lerp(pressure, load, 1 - Math.exp(-dt * 8));
    rideHud.frame(
      ride.elapsed,
      ride.charge,
      ride.air > 0,
      ride.spin,
      ride.grab,
    );
    music.update(
      moonlight.value,
      cover,
      !!land,
      boss.warning,
      boss.state,
      !!quiet.mode || peaceful,
      dive > 0.25,
      quiet.mode === "cruise",
    );
    foley.update(boss.state, boss.warning);
    if (rideHud.getSnapshot().sound) {
      sound.update({
        weather,
        snow: polarWeight(x, z),
        speed: land ? 0 : ride.speed,
        lean: land ? 0 : ride.lean,
        air: ride.air,
        recovery: ride.recovery,
        crest: land ? 0 : w.crest * depth,
        rise: land ? 0 : rise,
        cover: Math.max(
          cover,
          dive,
          0.58 * opening(x, z),
          1 -
            T.MathUtils.smoothstep(
              Math.hypot(x - falls.x, z - falls.z - 13),
              0,
              5,
            ),
        ),
      });
    }
    model.setPower(powers.active ?? powers.skillId);
    const flight = kite.motion(ride);
    const smooth = T.MathUtils.smoothstep;
    const f = stunts.flight;
    const grindLoad = stunts.grinding
      ? 0.55 + 0.34 * smooth(f, 1.06, wing.release)
      : 0;
    const catchLoad =
      stunts.site?.kind === "heli"
        ? smooth(f, 1.55, 1.88) * (1 - smooth(f, 1.88, 2.55))
        : 0;
    // A rider coming out of a flip extends their legs to meet the face.
    const reachWater =
      stunts.site && ride.air && ride.vertical < 0
        ? 1 - smooth(ride.air / Math.max(0.1, -ride.vertical), 0.06, 0.38)
        : 0;
    const tuck = Math.max(
      air.tuck,
      flight.tuck * 0.83,
      grindLoad,
      catchLoad * 0.54,
    );
    const holdGrab =
      !!stunts.site &&
      air.tuck > 0.64 &&
      !reachWater &&
      (air.move === "Backflip" ||
        air.move === "Method air" ||
        air.move === "Cork 540");
    if (stunts.site) {
      model.root.rotation.x +=
        stunts.armTilt + 0.065 * stunts.load - 0.115 * reachWater;
      if (stunts.grinding) model.root.rotation.x *= 0.16;
    }
    groundPose.forward = groundPose.side = 0;
    if (!land) groundPose.pivot = groundPose.drive = groundPose.velocity = 0;
    if (land && fraction > 0.845 && beach > 0.9)
      measureSlope(land, x, z, fraction, dx, dz);
    model.pose(
      ride,
      holdGrab ||
        (keys.has("Space") && !kite.active) ||
        tricks.move === "Air grab" ||
        (air.move === "Rodeo flip" && air.tuck > 0.1),
      dt,
      cover,
      side,
      pressure + 0.48 * stunts.load,
      beach,
      phase,
      gait,
      float,
      tuck * (1 - 0.88 * reachWater),
      beachCarry(fraction),
      grip.mix,
      grip.kick,
      quiet,
      flowing ? style : undefined,
      weapon,
      armed
        ? 0
        : w.crest > 0.15
          ? Math.cos(ride.heading) * w.dx - Math.sin(ride.heading) * w.dz
          : 0,
      boss.finale(ride.elapsed) ?? -1,
      kite.mix,
      flight.kick,
      kite.bank,
      land ? groundPose : undefined,
      relativeSpeed,
    );
    if (
      wash(ride.elapsed, model.root, model.hands, at, quiet.sit + quiet.paddle)
    )
      sound.cue("splash", quiet.paddle > 0.5 ? 0.27 : 0.12);
    air.apply(model.root, ride);
    const curl = reduced ? 0 : stunts.inverted;
    if (stunts.site?.kind === "plane" && f > 0) {
      const slide = smooth(f, 0.48, 0.86) * (1 - smooth(f, 1.2, 1.54));
      model.root.rotateY(0.58 * slide);
      model.root.rotateZ(-0.11 * slide);
    }
    if (curl > 0 && curl < 1) {
      const roll = curl * Math.PI * 2;
      model.root.position.x += 0.87 * Math.sin(roll);
      model.root.position.y += 0.87 * (1 - Math.cos(roll));
      model.root.rotateZ(roll);
    }
    if (stunts.grade === "Wipeout" && !reduced && !ride.air) {
      const u = T.MathUtils.smoothstep(stunts.impact, 0, 0.85);
      model.root.position.y -= 0.68 * Math.sin(Math.PI * u);
      model.root.rotateX(-2 * Math.PI * u);
    }
    if (kite.mix || flight.roll) {
      // Roll about the harness rather than the tail of the board.
      const roll = flight.roll;
      model.root.rotateZ(
        roll +
          kite.mix * (0.12 * Math.cos(ride.elapsed * 1.1) - kite.bank * 0.34),
      );
      model.root.rotateY(
        0.43 * flight.kick + 0.17 * flight.tuck * Math.sin(flight.loop),
      );
      model.root.rotateX(-0.22 * flight.kick);
      model.root.position.y += 0.27 * (1 - Math.cos(roll));
      model.root.position.x += 0.27 * Math.sin(roll) * Math.cos(yaw);
      model.root.position.z -= 0.27 * Math.sin(roll) * Math.sin(yaw);
    }
    drawKite(ride, kite);
    const board = model.root.position;
    showRun(
      stunts,
      x,
      height,
      z,
      at,
      board,
      reduced,
      ride.elapsed,
      !peaceful &&
        !quiet.mode &&
        !boss.near &&
        !land &&
        !kite.equipped &&
        !powers.active,
      ride.heading,
    );
    scenery.draw(
      x,
      z,
      ride.elapsed,
      kite.active,
      moonlight.value,
      tide.jet,
      tide.shower,
      reduced,
    );
    if (armed) {
      const tip = gear.grip(model.hands[0]);
      if (shotThisFrame) boss.setMuzzle(tip);
      if (castThisFrame) boss.setSpecialMuzzle(tip);
    }
    boss.render(ride);
    return {
      x,
      z,
      height,
      sit: quiet.sit,
      paddle: quiet.paddle,
      cruise: quiet.cruise,
      dive,
      cover,
      accent: reduced ? 0 : turnAccent,
      footBob: land ? Math.cos(phase * 2) * gait : 0,
      stunt: stunts.site?.kind,
      stuntMix: stunts.mix,
      skyhookIntro: stunts.intro,
      stuntAge: stunts.time,
      stuntLoad: stunts.load,
      stuntHit: stunts.impact,
      stuntFailed: stunts.grade === "Wipeout",
      stuntStrike: stunts.strike,
      stuntAlong: stunts.along,
      stuntVariant: stunts.variant,
      stuntFlight: stunts.flight,
      kite: kite.mix,
      kiteSide: kite.side,
      air: ride.air * unit,
      compression: ride.compression,
      encounter,
      vertical: ride.vertical * unit,
      recovery: ride.recovery,
      wallSide: side,
      waterline: water.heightAt,
      weather,
      boss: boss.state,
      finale: boss.finale(ride.elapsed),
      boosting:
        (sprint && ride.speed > 10) ||
        barrelBoost ||
        powers.skillId === "manta" ||
        powers.active === "Surge" ||
        (drive && rideHud.boosting(ride.elapsed)),
      speed: ride.speed,
      lean: ride.lean,
      heading: ride.heading,
      wet: !land,
      size,
    };
  }
  return {
    get stuntSite() {
      return stunts.site;
    },
    get neon() {
      return stunts.site?.kind === "neon" ? stunts.mix : 0;
    },
    get polarTerrain() {
      return mountains;
    },
    get cruising() {
      return quiet.mode === "cruise";
    },
    get beacons() {
      return powers.beacons;
    },
    weather: climate.frame,
    root: model.root,
    water,
    start: locateStart,
    input,
    update,
    resumeSound() {
      sound.resume();
      music.resume();
    },
    disposeSound() {
      music.stop();
      sound.setEnabled(false);
    },
    stopSound() {
      music.pause();
      sound.pause();
    },
    release() {
      music.pause();
      sound.pause();
      keys.clear();
      special = undefined;
      trigger = activate = skill = false;
      pop = false;
      ride.charge = 0;
      rideHud.frame(ride.elapsed, 0, ride.air > 0, ride.spin, ride.grab);
    },
  };
}

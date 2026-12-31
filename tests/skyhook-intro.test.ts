import { mapCamera } from "../src/surf/mapCamera";
import { Vector3 } from "three";

import { test } from "node:test";
import assert from "node:assert/strict";
import { skyhookWeight, skyhookAttempts } from "../src/surf/skyhookIntro";
import { skyhook, stuntRun } from "../src/surf/stuntRuns";
import { newRide } from "../src/surf/ride";

test("Skyhook counts actual lifts, keeps two across reloads and respects reduced motion", () => {
  let value: string | null = null;
  const store = () => ({
    getItem: () => value,
    setItem: (_k: string, v: string) => {
      value = v;
    },
  });
  const s = stuntRun(skyhookAttempts(store));
  const start = (reduced = false) => {
    s.start(skyhook.id);
    const r = newRide(skyhook.x / 0.32, skyhook.z / 0.32, 0);
    for (let i = 0; i < 6; i++)
      assert.equal(
        s.tick(
          r,
          skyhook.x,
          skyhook.z,
          1 / 60,
          true,
          true,
          false,
          true,
          0,
          0,
          reduced,
        ),
        "carry",
      );
    return s.intro;
  };
  assert.equal(start(true), 0);
  assert.equal(value, null);
  assert.equal(start(), 1);
  assert.equal(value, "1");
  assert.equal(start(), 0.64);
  assert.equal(start(), 0);
  assert.equal(skyhookAttempts(store)(), 0);
});
test("blocked storage still limits cutaways and a manual drop settles early", () => {
  const next = skyhookAttempts(() => {
    throw Error("blocked");
  });
  const long = next(),
    short = next();
  assert.ok(long > short && short > 0);
  assert.equal(next(), 0);
  assert.equal(skyhookWeight(long, 0, -1, true), 0);
  assert.ok(skyhookWeight(long, 0.45, -1, true) > 0.8);
  assert.equal(skyhookWeight(long, 0.56, 0.35, false), 0);
  assert.equal(skyhookWeight(short, 0.72, -1, true), 0);
});
test("the ocean pickup and menu start share the same intro allowance", () => {
  let attempts = 0;
  const s = stuntRun(() => (++attempts === 1 ? 1.25 : 0.68));
  const r = newRide(skyhook.x / 0.32, skyhook.z / 0.32, 0);
  const tick = () =>
    s.tick(r, skyhook.x, skyhook.z, 1 / 60, true, true, false, true, 0);
  assert.equal(tick(), "carry");
  assert.equal(s.intro, 0);
  for (let i = 0; i < 24; i++) tick();
  assert.ok(s.intro > 0.8);
  assert.equal(attempts, 1);
  s.start(skyhook.id);
  r.elapsed = 0;
  tick();
  assert.equal(s.intro, 0.64);
});

test("the Skyhook move keeps the board visible in portrait, landscape and desktop", () => {
  for (const aspect of [390 / 844, 844 / 390, 16 / 9]) {
    const lens = mapCamera();
    for (const menu of [false, true])
      for (const seconds of [1.25, 0.68, 0]) {
        const r = newRide(skyhook.x / 0.32, skyhook.z / 0.32, 0);
        const s = stuntRun(() => seconds);
        if (menu) s.start(skyhook.id);
        for (let frame = 0; frame < 100; frame++) {
          s.tick(r, r.x * 0.32, r.z * 0.32, 1 / 60, true, true, false, true, 0);
          const x = r.x * 0.32,
            z = r.z * 0.32,
            height = r.air * 0.32;
          lens.follow(
            {
              x,
              z,
              height,
              heading: 0,
              lean: 0,
              wet: true,
              encounter: false,
              boosting: false,
              speed: r.speed,
              size: 0.32,
              air: height,
              compression: 0,
              cover: 0,
              waterline: () => 0,
              stunt: "heli",
              stuntAge: s.time,
              stuntMix: s.mix,
              skyhookIntro: s.intro,
              stuntFlight: s.flight,
            },
            aspect,
            1 / 60,
            frame === 0,
            false,
            [],
          );
          const board = new Vector3(x, height, z).project(lens.camera);
          assert.ok(
            Math.abs(board.x) < 0.9 && Math.abs(board.y) < 0.94 && board.z < 1,
            "board outside frame " +
              [aspect, frame, menu, seconds, board.x, board.y].join(","),
          );
        }
      }
    lens.dispose();
  }
});

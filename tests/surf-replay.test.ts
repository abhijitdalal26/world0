import { test } from "node:test";
import assert from "node:assert/strict";
import { replayCamera, lastReplay } from "../src/surf/replay";
import { mobileResolution } from "../src/surf/mobileResolution";
import { weatherCycle } from "../src/surf/weather";

test("a missed run preserves the last clean clip, the finale replaces it and leaving frees it", (t) => {
  const replay = replayCamera(true);
  const canvas = {
    width: 800,
    height: 400,
    getContext: () => ({ drawImage() {} }),
    toBlob: (cb: BlobCallback) => cb(new Blob(["frame"])),
  };
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => canvas },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  });
  const frame = {
    wet: true,
    boss: { vulnerable: false },
    stunt: "twin",
    stuntAge: 0,
    stuntFailed: false,
    stuntHit: -1,
    air: 0,
    vertical: 0,
    finale: -1,
  };
  function tick() {
    replay.update(frame as Parameters<typeof replay.update>[0], 0.04);
    replay.capture(canvas as unknown as HTMLCanvasElement, false);
  }
  for (let i = 0; i < 315; i++) {
    frame.stuntAge = i * 0.04;
    frame.air = i === 245 ? 3 : 0;
    frame.stuntHit = (i - 285) * 0.04;
    tick();
  }
  const clip = lastReplay()!;
  assert.equal(clip.title, "Twin Arches");
  assert.ok(clip.peak > 9 && clip.frames.length <= 165);
  frame.stuntAge = 0;
  frame.stuntHit = -1;
  for (let i = 0; i < 50; i++) tick();
  frame.stuntFailed = true;
  frame.stuntHit = 1;
  tick();
  assert.equal(lastReplay(), clip);
  frame.stunt = "";
  frame.boss.vulnerable = true;
  for (let i = 0; i < 120; i++) tick();
  assert.equal(lastReplay(), clip);
  frame.boss.vulnerable = false;
  tick();
  assert.equal(lastReplay(), clip);
  frame.boss.vulnerable = true;
  for (let i = 0; i < 130; i++) tick();
  frame.boss.vulnerable = false;
  for (let i = 0; i < 165; i++) {
    frame.finale = i * 0.04;
    tick();
  }
  assert.equal(lastReplay()?.title, "Kraken falls");
  const finish = lastReplay()!;
  assert.ok(finish.peak - finish.frames[0].at > 2);
  assert.ok(finish.frames.length <= 165);
  replay.reset();
  assert.equal(lastReplay(), null);
});
test("phones react to very slow frames within two seconds and wait for sustained headroom", () => {
  const phone = mobileResolution();
  for (let i = 0; i < 32; i++) phone.sample(60);
  assert.equal(phone.low, true);
  for (let i = 0; i < 580; i++) phone.sample(16);
  assert.equal(phone.low, false);
});
test("distant weather precedes rain and clears", () => {
  const w = weatherCycle(() => 0);
  const approaching = w.update(87, 0);
  assert.ok(
    approaching.front! > 0 && !approaching.active && !approaching.strength,
  );
  assert.equal(w.update(22, 0).front, 0);
  w.reset();
  assert.equal(w.frame.front, 0);
});

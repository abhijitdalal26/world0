import assert from "node:assert/strict";
import test from "node:test";
import { slamDistance, slamGap, slamSurface } from "../src/surf/slamWave";
import { den, worldPoint } from "../src/surf/krakenPath";
import { slamImpact } from "../src/surf/slamMotion";
import { riderScale, ridingWater } from "../src/surf/mapWater";
import { newRide } from "../src/surf/ride";

test("both arm impacts launch a breaking front with low passages locked to the warning", () => {
  for (const side of [-1, 1]) {
    const local = slamImpact(side);
    const strike = worldPoint(local.x, local.z);
    const x = strike.x - den.x,
      z = strike.z - den.z;
    assert.ok(slamDistance(x, z) < 1e-9);
    const bearing = Math.atan2(x - 6, z);
    assert.equal(slamGap(x - 6, z, bearing), false);
    assert.equal(slamSurface(x - 6, z, 1, bearing).height, 1.4);
    assert.equal(slamGap(x - 6, z, bearing + Math.PI / 8), true);
    const pass = slamSurface(x - 6, z, 1, bearing + Math.PI / 8).height;
    assert.ok(pass > 0 && pass < 0.3);
    for (const t of [-1, 0, 0.4, 1.8, 5.6])
      assert.equal(slamSurface(x - 6, z, t, bearing).height, 0);
  }
});

test("surface rates include both the passing lip and side slope of a teal opening", () => {
  const h = 1e-5;
  for (const [x, z, t] of [
    [-11, 8, 0.13],
    [-17, 9, 1],
    [-15, -10, 1],
    [19, 6, 5.15],
  ]) {
    const bearing = Math.atan2(x, z) + 0.21;
    const w = slamSurface(x, z, t, bearing);
    const at = (a: number, b: number, c: number) =>
      slamSurface(x + a, z + b, t + c, bearing).height;
    assert.ok(w.height > 0);
    assert.ok(Math.abs(w.dx - (at(h, 0, 0) - at(-h, 0, 0)) / (2 * h)) < 0.0001);
    assert.ok(Math.abs(w.dz - (at(0, h, 0) - at(0, -h, 0)) / (2 * h)) < 0.0001);
    assert.ok(
      Math.abs(w.heightRate - (at(0, 0, h) - at(0, 0, -h)) / (2 * h)) < 0.001,
    );
  }
});

test("the rendered waterline and physics share the crest even when predicting landing", () => {
  const documentBefore = Object.getOwnPropertyDescriptor(
    globalThis,
    "document",
  );
  const brush = {
    fillRect() {},
    getImageData: () => ({
      data: new Uint8ClampedArray(256 * 256 * 4).fill(255),
    }),
  };
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => ({ getContext: () => brush }) },
  });
  try {
    const water = ridingWater([], true);
    const x = den.x - 16.5,
      z = den.z + 7.2;
    const r = newRide(x / riderScale, z / riderScale, 0);
    r.elapsed = 7;
    water.update(r, false, 0, 0, true);
    const base = water.heightAt(x, z);
    const bearing = Math.atan2(-16.5, 7.2);
    water.material.uniforms.lair.value.set(den.x, den.z, 1);
    water.material.uniforms.attack.value.set(1, 6, bearing, 1);
    water.syncSlam(7);
    const at = water.heightAt(x, z);
    assert.ok(Math.abs(at - base - 1.4) < 1e-6);
    assert.ok(
      Math.abs(at - water.sample(r.x, r.z, 7).height * riderScale) < 1e-6,
    );
    assert.ok(water.slamAt(x, z, 7.4).height < 0.5);
    water.reset();
    assert.equal(water.heightAt(x, z), base);
    water.dispose();
  } finally {
    if (documentBefore)
      Object.defineProperty(globalThis, "document", documentBefore);
    else Reflect.deleteProperty(globalThis, "document");
  }
});

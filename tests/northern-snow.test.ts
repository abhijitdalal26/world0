import test from "node:test";
import assert from "node:assert/strict";
import { mapCamera } from "../src/surf/mapCamera";
import { northernSnow } from "../src/surf/northernSnow";
import { polarWeight } from "../src/surf/polar";
import { surfMix } from "../src/surf/sound";
import { weatherCycle } from "../src/surf/weather";

const ride = {
  x: -47,
  z: -586,
  heading: 0,
  height: 0,
  speed: 6,
  lean: 0,
  air: 0,
  compression: 0,
  cover: 0,
  encounter: false,
  boosting: false,
  wet: true,
  size: 0.32,
};

test("northern storms switch from rain to drifting snow and mute the rain track", () => {
  const cycle = weatherCycle(() => 0);
  cycle.preview();
  const weather = cycle.update(12, 0);
  const lens = mapCamera();
  const rain = lens.sky.getObjectByName("Coastal rainfall")!;
  const snow = lens.sky.getObjectByName("Northern snowfall")!;
  for (let z = -430; z >= -586; z--) {
    lens.follow({ ...ride, z, weather }, 1.6, 1 / 60, false, false, []);
    const mix = surfMix({
      ...ride,
      weather,
      snow: polarWeight(ride.x,z),
      recovery: 0,
      crest: 0,
    });
    assert.ok(!(rain.visible && snow.visible));
    assert.equal(rain.visible, mix.rain > 0);
    if (polarWeight(ride.x,z) === 0) assert.equal(rain.visible, true);
    if (polarWeight(ride.x,z) === 1) assert.equal(snow.visible, true);
  }
  lens.follow({ ...ride, weather }, 1.6, 1 / 60, false, true, []);
  assert.ok(!rain.visible && !snow.visible);
  lens.follow(
    { ...ride, weather, dive: 1, height: -3 },
    1.6,
    1 / 60,
    false,
    false,
    [],
  );
  assert.ok(!rain.visible && !snow.visible);
  lens.dispose();
});

test("snow falls in calm air and the original sky returns on a trip south", () => {
  const lens = mapCamera(true);
  function at(z: number) {
    lens.follow({ ...ride, z }, 0.6, 1 / 60, true, false, []);
    lens.light(0, 0);
    return [
      lens.fog.color.getHex(),
      lens.sky.material.uniforms.high.value.getHex(),
      lens.sky.getObjectByName("Northern snowfall")!.visible,
    ];
  }
  const south = at(0);
  const north = at(-586);
  assert.equal(north[2], true);
  assert.equal(south[2], false);
  assert.notEqual(north[0], south[0]);
  assert.notEqual(north[1], south[1]);
  assert.deepEqual(at(0), south);
  lens.dispose();
});

test("mobile flakes use a smaller packed point buffer and storm gusts increase density", () => {
  const mobile = northernSnow(true),
    desktop = northernSnow(false);
  assert.ok(
    mobile.snow.geometry.attributes.position.count <
      desktop.snow.geometry.attributes.position.count / 2,
  );
  for (const layer of [mobile, desktop]) {
    const points = layer.snow.geometry;
    const seed = points.attributes.position.array;
    layer.update(0.1, 0.8, 0);
    const calm = points.drawRange.count;
    layer.update(0.1, 1, 1);
    assert.ok(points.drawRange.count > calm);
    assert.equal(points.attributes.position.array, seed);
    assert.equal(layer.snow.material.depthWrite, false);
    assert.equal(layer.snow.material.depthTest, true);
    layer.update(0.1, 0, 0);
    assert.equal(layer.snow.visible, false);
    points.dispose();
    layer.snow.material.dispose();
  }
});

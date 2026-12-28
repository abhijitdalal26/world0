import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { ridingWater, riderScale, swellHeight } from "../src/surf/mapWater";
import { coastalRain } from "../src/surf/stormSky";
import { newRide, surface } from "../src/surf/ride";
import { coast, sea } from "../src/surf/coast";
import { mapIslands, type World } from "../src/layout";

test("the single ocean mesh spends its triangle budget at riding distance", () => {
  const scene = new T.Scene();
  sea(scene);
  const g = (scene.getObjectByName("Swell surface") as T.Mesh).geometry;
  const xs = [
    ...new Set(
      Array.from({ length: g.attributes.position.count }, (_, i) =>
        g.attributes.position.getX(i),
      ),
    ),
  ].sort((a, b) => a - b);
  const center = xs.indexOf(0);
  assert.ok(g.index && g.index.count / 3 < 50000);
  assert.equal(xs[0], -245);
  assert.equal(xs.at(-1), 245);
  assert.ok(xs[center + 1] - xs[center] < 1);
  assert.ok(xs.at(-1)! - xs.at(-2)! > 5);
});

test("curved rail wash follows movement, fades in air and clears on relaunch", () => {
  const scene = new T.Scene(),
    update = sea(scene);
  const wake = (scene.getObjectByName("Carved rail wash") as T.Mesh).geometry;
  const data = wake.attributes.position.array;
  for (let frame = 0; frame < 500; frame++) {
    const t = frame / 60;
    update(Math.sin(t) * 8, t * 6, t, Math.atan2(8 * Math.cos(t), 6), 0);
    assert.ok(wake.drawRange.count <= wake.index!.count);
  }
  assert.ok(wake.drawRange.count > 0);
  assert.equal(data, wake.attributes.position.array);
  assert.ok(data.every(Number.isFinite));
  assert.ok(wake.attributes.detail.array.every(Number.isFinite));
  update(10, 52, 11, 0, 2);
  assert.equal(wake.drawRange.count, 0);
  update(0, -5, 0, 0, 0);
  assert.equal(wake.drawRange.count, 0);
});

test("new shore silhouettes leave the chosen company's chart and docks intact", () => {
  const world: World = JSON.parse(readFileSync("public/world.json", "utf8"));
  const map = mapIslands(world);
  const home = map.find((i) => i.company.id === "AAPL")!;
  const chart = new T.Scene(),
    destinations = coast(chart, world, "AAPL");
  assert.equal(destinations[0].id, home.company.id);
  assert.equal(destinations.length, 12);
  assert.equal(destinations.filter((i) => i.snow).length, 3);
  assert.equal(chart.children.length, 1, "all terrain and markers are merged");
  for (const d of destinations) {
    const island = map.find((i) => i.company.id === d.id)!;
    assert.equal(d.x, (island.x - home.x) * 9);
    assert.equal(d.z, (island.z - home.z) * 9);
    assert.equal(d.r, island.r * 5.8);
    assert.equal(d.dockZ, d.z + d.r + 4);
  }
  const g = (chart.children[0] as T.Mesh).geometry;
  for (const a of ["position", "color", "normal"])
    assert.ok(g.attributes[a].array.every(Number.isFinite), a);
});

test("a switch landing leaves the wake behind the actual travel direction", () => {
  const scene = new T.Scene(),
    update = sea(scene);
  const wake = (scene.getObjectByName("Carved rail wash") as T.Mesh).geometry;
  // Travel forward in +z; the switch-stance board points backward.
  for (let frame = 0; frame < 15; frame++)
    update(0, frame / 2, frame / 30, Math.PI, 0, 0);
  assert.ok(wake.drawRange.count > 0);
  const lastRow = wake.drawRange.count / 12;
  const pos = wake.attributes.position;
  for (let lane = 0; lane < 4; lane++)
    assert.ok(pos.getZ(lastRow * 4 + lane) < 7);
  assert.ok(pos.getX(lastRow * 4) < 0);
  assert.ok(pos.getX(lastRow * 4 + 3) > 0);
});

test("rail wash strengthens at speed and spreads farther on the loaded rail", () => {
  const trace = (speed: number, lean: number) => {
    const scene = new T.Scene(),
      update = sea(scene);
    for (let n = 0; n <= 25; n++)
      update(0, n / 3, n / 20, 0, 0, 0, speed, lean);
    const g = (scene.getObjectByName("Carved rail wash") as T.Mesh).geometry;
    const pos = g.attributes.position,
      style = g.attributes.detail;
    return {
      spread: Math.abs(pos.getX(1)),
      opposite: Math.abs(pos.getX(3)),
      opacity: style.getZ(0),
    };
  };
  const slow = trace(3, 0),
    fast = trace(14, 0),
    carve = trace(14, 1);
  assert.ok(fast.spread > slow.spread && fast.opacity > slow.opacity);
  assert.ok(carve.spread > fast.spread && carve.opacity >= fast.opacity);
  assert.ok(carve.spread > carve.opposite);
});

test("takeoff leaves an aging wake, but a landing starts a disconnected wash", () => {
  const scene = new T.Scene(),
    update = sea(scene);
  const g = (scene.getObjectByName("Carved rail wash") as T.Mesh).geometry;
  for (let n = 0; n <= 15; n++) update(0, n / 2, n / 30, 0, 0);
  const before = g.drawRange.count;
  update(0, 8, 0.55, 0, 0.6);
  update(0, 11, 0.85, 0, 1.2);
  assert.ok(g.drawRange.count > 0 && g.drawRange.count <= before);
  update(0, 13, 1, 0, 0);
  update(0, 13.5, 1.07, 0, 0);
  for (let i = 0; i < g.drawRange.count; i += 3) {
    const verts = [0, 1, 2].map((k) =>
      g.attributes.position.getZ(g.index!.getX(i + k)),
    );
    assert.ok(
      Math.max(...verts) - Math.min(...verts) < 2,
      "no connected triangles over jump",
    );
  }
  update(0, 26, 3.7, 0, 0);
  assert.equal(g.drawRange.count, 0);
});

function withDepthMask(
  value: number,
  run: (water: ReturnType<typeof ridingWater>) => void,
  compact = false,
) {
  const documentBefore = Object.getOwnPropertyDescriptor(
    globalThis,
    "document",
  );
  const brush = {
    fillRect() {},
    getImageData: () => ({
      data: new Uint8ClampedArray(256 * 256 * 4).fill(value),
    }),
  };
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => ({ getContext: () => brush }) },
  });
  try {
    const water = ridingWater([], compact);
    try {
      run(water);
    } finally {
      water.dispose();
    }
  } finally {
    if (documentBefore)
      Object.defineProperty(globalThis, "document", documentBefore);
    else Reflect.deleteProperty(globalThis, "document");
  }
}

test("board, boats and falling spray share the same swell through a mask recenter", () => {
  for (const channel of [0, 128, 255]) {
    withDepthMask(channel, (water) => {
      const wet = channel / 255;
      const ride = newRide(0, -1, 0);
      const effects = water.group.children[1];
      assert.equal(effects.scale.y, swellHeight);
      for (const x of [0, 5.99, 6.01, 12.18]) {
        ride.x = x / riderScale;
        ride.elapsed += 0.37;
        const z = ride.z * riderScale;
        water.update(ride, false, 1 / 60, 0);
        const board = water.sample(ride.x, ride.z, ride.elapsed);
        const sea = surface(ride.x, ride.z, ride.elapsed);
        const expected = sea.height * wet * swellHeight;
        assert.ok(Math.abs(board.height * riderScale - expected) < 1e-9);
        assert.ok(Math.abs(water.heightAt(x, z) - expected) < 1e-9);
        const distant = surface((x + 10.5) / riderScale, ride.z, ride.elapsed);
        // Halfway through the fade the swell halves, even if the
        // sampling grid has snapped. Dry ground stays dry at all ranges.
        const half = distant.height * wet * swellHeight * 0.5;
        assert.ok(Math.abs(water.heightAt(x + 10.5, z) - half) < 1e-9);
        assert.equal(water.heightAt(x + 9, z + 9), 0);
      }
    });
  }
});

test("atlas wake follows travel when riding switch and touchdown foam stays at contact", () => {
  withDepthMask(255, (water) => {
    const ride = {
      ...newRide(0, 8, 0),
      switchStance: true,
      speed: 12,
      elapsed: 2,
    };
    const { travel, splash, rider } = water.material.uniforms;
    water.update(ride, false, 1 / 60, 0.9);
    assert.equal(rider.value.z, Math.PI);
    assert.equal(travel.value.y, 1);
    assert.ok(travel.value.w > 0);
    assert.equal(splash.value.y, 8 * riderScale);
    assert.equal(splash.value.z, 2);
    const initial = splash.value.clone();
    ride.z += 2;
    ride.elapsed += 0.2;
    ride.air = 0.5;
    water.update(ride, false, 1 / 60, 0);
    assert.equal(travel.value.w, 0);
    assert.ok(splash.value.equals(initial));
    water.reset();
    assert.equal(splash.value.w, 0);
  });
});

test("touch rendering keeps the near wave grid and physical storm while cutting distant geometry", () => {
  const rain = coastalRain(true);
  assert.equal(rain.geometry.attributes.drop.count, 1600);
  rain.geometry.dispose();
  rain.material.dispose();
  withDepthMask(
    255,
    (water) => {
      const sea = water.group.children[0] as T.Mesh;
      const g = sea.geometry;
      assert.ok(g.index!.count / 3 < 17000);
      const x = Array.from({ length: 93 }, (_, i) =>
        g.attributes.position.getX(i),
      );
      assert.ok(x.every((v, i) => i === 0 || v > x[i - 1]));
      assert.equal(x[0], -x.at(-1)!);
      assert.ok(x.at(-1)! > 85);
      for (let i = -20; i <= 20; i++) assert.equal(x[46 + i], (i * 28) / 128);
      const ride = newRide(12, 3, 0.1);
      water.weather(1, 0, 1.54);
      water.update(ride, false, 1 / 60, 0);
      const expected =
        surface(ride.x, ride.z, ride.elapsed).height * swellHeight * 1.54;
      assert.ok(
        Math.abs(
          water.sample(ride.x, ride.z, ride.elapsed).height * riderScale -
            expected,
        ) < 1e-9,
      );
      assert.ok(
        Math.abs(
          water.heightAt(ride.x * riderScale, ride.z * riderScale) - expected,
        ) < 1e-9,
      );
      const barrel = water.group.getObjectByName(
        "Peeling island swell",
      ) as T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
      const tile = water.material.uniforms.waterTile.value as T.DataTexture;
      assert.equal(barrel.material.uniforms.waterTile.value, tile);
      const data = tile.image.data;
      assert.equal(data.byteLength, 65536);
      const end = data.length - 4;
      assert.equal(data[end + 1], data[end - 4 * 127]);
      assert.equal(data[end + 2], data[4 * 127]);
      assert.equal(data[end + 3], data[0]);
    },
    true,
  );
});

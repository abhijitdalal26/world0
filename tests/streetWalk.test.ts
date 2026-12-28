import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { readFileSync } from "node:fs";
import { mapIslands, siteUnit } from "../src/layout";
import { city, ground } from "../src/terrain";
import {
  beachCarry,
  pedestrianScale,
  streetWalk,
} from "../src/surf/streetWalk";
import { mapCamera } from "../src/surf/mapCamera";

const islands = mapIslands(
  JSON.parse(readFileSync("public/world.json", "utf8")),
);

test("board carry fades only within the sand band in either direction", () => {
  assert.equal(beachCarry(0.933), 0);
  assert.ok(Math.abs(beachCarry(0.9475) - 0.5) < 1e-6);
  assert.equal(beachCarry(0.965), 1);
});

test("walking scale follows street widths on large and small campuses", () => {
  for (const island of islands) {
    const size = pedestrianScale(island);
    assert.ok(size > 0 && size <= 0.19);
    assert.ok(size * 0.55 < siteUnit(island) * 0.11);
  }
});

test("walkers stand on the raised road and cannot step onto factory roofs", () => {
  for (const id of ["META", "TSLA", "NVDA"]) {
    const island = islands.find((i) => i.company.id === id)!;
    const campus = city(island);
    const unit = siteUnit(island);
    const parent = new T.Group();
    parent.scale.setScalar(unit);
    parent.position.set(island.x, 0, island.z);
    parent.add(campus);
    parent.updateMatrixWorld(true);
    const streets = streetWalk(() => campus);
    const y = ground * unit;
    const road = campus.localToWorld(new T.Vector3(2.28, 0, 1.4));
    const level = streets.floor(island, road.x, y, road.z);
    assert.ok(level > y + 0.04 * unit && level < y + 0.06 * unit, id);
    const center = streets.floor(island, island.x, y, island.z);
    assert.ok(center <= y + 0.092 * unit);
  }
});

test("walls stop forward motion and shorten the camera arm without lifting over roofs", () => {
  const wall = new T.Mesh(new T.BoxGeometry(3, 4, 0.2));
  wall.position.set(0, 1, -0.49);
  wall.updateMatrixWorld();
  const street = streetWalk(() => wall);
  assert.equal(street.move(islands[0], 0, 0, 0, 0, -0.45).length(), 0);
  assert.equal(street.move(islands[0], 0, 0, 0, 0.45, 0).length(), 0.45);
  const slide = street.move(islands[0], 0, 0, 0, 0.15, -0.45);
  assert.ok(Math.abs(slide.x - 0.15) < 1e-6 && Math.abs(slide.z) < 1e-6);
  const lens = mapCamera();
  const person = {
    x: 0,
    z: 0,
    height: 0,
    heading: 0,
    speed: 0,
    lean: 0,
    air: 0,
    compression: 0,
    cover: 0,
    wet: false,
    encounter: false,
    boosting: false,
    size: 0.15,
  };
  lens.follow(person, 1.5, 1 / 60, true, false, [wall]);
  assert.ok(lens.camera.position.z > -0.39 && lens.camera.position.y < 0.5);
  // A branch overlapping one shoulder misses the center ray.
  const branch = new T.Mesh(new T.BoxGeometry(0.025, 0.3, 0.04));
  branch.position.set(0.021, 0.34, -0.55);
  branch.updateMatrixWorld();
  lens.follow(person, 1.5, 1 / 60, false, false, [branch]);
  for (let j = 0; j < 40; j++)
    lens.follow(person, 1.5, 1 / 60, false, false, [branch]);
  assert.ok(lens.camera.position.z > -0.53 && !lens.closeUp);
  lens.lookAround(200, 0);
  lens.zoomStreet(200);
  for (let j = 0; j < 60; j++)
    lens.follow(person, 1.5, 1 / 60, false, false, [wall]);
  assert.ok(lens.camera.position.x > 1);
  lens.recenter();
  lens.follow(person, 1.5, 1 / 60, false, false, []);
  assert.ok(Math.abs(lens.camera.position.x) < 0.001);
});

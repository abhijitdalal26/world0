import assert from "node:assert/strict";
import { test } from "node:test";
import type { Island } from "../src/layout";
import { channelLabels } from "../src/surf/channelLabels";

function island(name: string, x: number, z: number, r = 4) {
  return { company: { name, id: name }, x, z, r } as Island;
}
const measure = (s: string) => s.length * 0.6;

test("map labels follow the chart rotation around the rider and leave remote islands off the chart", () => {
  const nearby = [island("Meta", 28, 10), island("Intel", 120, 200)];
  const north = channelLabels(nearby, 15, 10, 0, false, measure);
  const east = channelLabels(nearby, 15, 10, Math.PI / 2, false, measure);
  assert.equal(north.labels.length, 1);
  assert.equal(north.labels[0].name, "Meta");
  assert.equal(north.labels[0].x, -13);
  assert.ok(Math.abs(north.labels[0].y) < 1e-8);
  assert.ok(Math.abs(east.labels[0].x) < 1e-8);
  assert.equal(east.labels[0].y, -13);
});

test("the closest shore wins a collision and a near tie keeps the visible island", () => {
  const pair = [island("Intel", 10, 12), island("Meta", 13, 12, 8)];
  const first = channelLabels(pair, 0, 0, 0, false, measure);
  assert.deepEqual(
    first.labels.map((l) => l.name),
    ["Meta"],
  );
  pair[1].r = 5.9;
  const next = channelLabels(pair, 0, 0, 0, false, measure, first.labels);
  assert.deepEqual(
    next.labels.map((l) => l.name),
    ["Meta"],
  );
});

test("dense rotating charts keep names inside the frame and clear of other names and the player", () => {
  const islands = [
    island("Microsoft", 0, 0),
    island("Samsung Electronics", 23, -11),
    island("Apple", -21, 8),
    island("TSMC", -6, 18),
    island("ASML", 15, 12),
    island("China Communications Construction", -14, -11),
  ];
  for (const compact of [true, false]) {
    let previous: ReturnType<typeof channelLabels>["labels"] = [];
    for (let i = 0; i < 180; i++) {
      const { size, labels } = channelLabels(
        islands,
        0,
        0,
        (i * Math.PI) / 90,
        compact,
        measure,
        previous,
      );
      assert.ok(labels.length > 0 && labels.length <= (compact ? 2 : 4));
      assert.equal(labels[0].id, "Microsoft");
      for (const [j, l] of labels.entries()) {
        assert.ok(Math.abs(l.x) + l.width / 2 < 25);
        assert.ok(l.y - size / 2 > -20 && l.y + size / 2 < 12);
        assert.ok(
          Math.abs(l.x) > l.width / 2 + 3 ||
            l.y + size / 2 < -4 ||
            l.y - size / 2 > 3,
        );
        for (const other of labels.slice(j + 1)) {
          assert.ok(
            Math.abs(other.x - l.x) > (other.width + l.width) / 2 + 1 ||
              Math.abs(other.y - l.y) > size,
          );
        }
      }
      previous = labels;
    }
  }
});

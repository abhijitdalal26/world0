import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { limitStep, mapBounds, wheelGesture } from "../src/navigation";
import { layout } from "../src/layout";
import { figureFor, hosts, people, guestPicks } from "../src/people";
import roster from "../src/studioPeople.json";
import { waterfrontSpot } from "../src/standing";

test("all coasts are accessible without a first-drag jump", () => {
  const islands = layout(
    JSON.parse(readFileSync("public/world.json", "utf8")).companies,
    "value",
    true,
  );
  const b = mapBounds(islands);
  for (const i of islands) {
    for (const delta of [-0.2, 0.2]) {
      assert.equal(
        limitStep(i.x + delta, i.x, b.minX - 6, b.maxX + 6),
        i.x + delta,
      );
      assert.equal(
        limitStep(i.z + delta, i.z, b.minZ - 6, b.maxZ + 6),
        i.z + delta,
      );
    }
  }
  assert.equal(limitStep(-455, -456, -350, 35), -455);
  assert.equal(limitStep(-457, -456, -350, 35), -456);
});
test("wheel bursts keep one mode and limit extreme zoom and pan deltas", () => {
  const gesture = wheelGesture();
  const event = (
    timeStamp: number,
    deltaY: number,
    deltaX = 0,
    ctrlKey = false,
  ) =>
    gesture({
      deltaMode: 0,
      timeStamp,
      deltaY,
      deltaX,
      ctrlKey,
      altKey: false,
      metaKey: false,
    });
  assert.equal(event(0, -9).kind, "pan");
  assert.equal(event(12, -122).kind, "pan");
  assert.equal(event(23, 1200).dy, 85);
  assert.equal(event(500, 100).kind, "zoom");
  assert.equal(event(530, 4).kind, "zoom");
  assert.ok(event(590, 5000, 0, true).factor < 1.18);
  assert.equal(event(600, 2, 0, true).kind, "pinch");
  assert.equal(event(640, 8, 4).kind, "pan");
});
test("all leaders and hosts have a static GLB and a matching portrait", () => {
  const all = Object.values(people).flat().concat(hosts);
  assert.deepEqual(
    new Set(roster),
    new Set(all.map((p) => p.photo.split("/")[1])),
  );
  for (const slug of roster) {
    const raw = readFileSync("public/models/standing/" + slug + ".glb");
    assert.equal(raw.toString("ascii", 0, 4), "glTF");
    assert.equal(raw.readUInt32LE(8), raw.length);
    const model = JSON.parse(
      raw.toString("utf8", 20, 20 + raw.readUInt32LE(12)),
    );
    assert.ok(model.meshes.length > 10);
    assert.ok(!model.animations?.length);
    const person = all.find((p) => p.photo.endsWith("/" + slug))!;
    assert.equal(
      figureFor(person),
      "./figures/" + (slug === "elon-musk" ? "" : "studio/") + slug + ".png",
    );
  }
});
test("co-leaders and visiting hosts have separate spots", () => {
  for (const [id, list] of Object.entries(people)) {
    const count = list.length + Number(!!guestPicks[id]);
    const spots = Array.from({ length: count }, (_, k) => waterfrontSpot(k));
    for (const [index, [x, z]] of spots.entries())
      for (const [u, v] of spots.slice(index + 1))
        assert.ok(Math.hypot(x - u, z - v) > 0.75);
  }
});

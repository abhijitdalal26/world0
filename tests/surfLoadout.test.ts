import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { findBoard, findRider, BOARDS, RIDERS } from "../src/surf/loadout";
import { railPoint } from "../src/surf/board";
import { surfer } from "../src/surf/surfer";
import { newRide } from "../src/surf/ride";

test("old or unknown preferences fall back to the original rack", () => {
  assert.equal(findRider("missing"), RIDERS[0]);
  assert.equal(findBoard(""), BOARDS[0]);
  assert.equal(new Set(BOARDS.map((b) => b.id)).size, BOARDS.length);
  assert.equal(new Set(RIDERS.map((b) => b.id)).size, RIDERS.length);
});

test("fish cuts a notch between the tail pins; gun draws into a narrow pintail", () => {
  const point = (id: (typeof BOARDS)[number]["id"], a: number) =>
    railPoint(id, -1.2, 0.17, a);
  const fish = point("manta", 0),
    pin = point("aurora", 0),
    stock = point("compass", 0);
  assert.ok(point("manta", Math.PI / 2).z - fish.z > 0.2);
  assert.ok(pin.x < stock.x / 6);
  assert.ok(pin.z < stock.z && fish.x > stock.x);
});

test("all nine kits pose on one rig; repeated choices retain board, switching disposes owned resources", () => {
  // The rig needs a drawing surface only to issue laminate paint commands.
  // Browser integration tests in a WebGL-capable environment cover actual pixels.
  const draw = new Proxy({}, { get: () => () => {}, set: () => true });
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => ({ getContext: () => draw }) },
  });
  try {
    const model = surfer(),
      r = newRide(0, 0, 0);
    let previousBoard = model.root.getObjectByName("board:compass")!;
    assert.ok(previousBoard);
    for (const rider of RIDERS)
      for (const deck of BOARDS) {
        let disposed = 0,
          releasedTexture = 0;
        const hull = previousBoard.children[0] as T.Mesh<
          T.BufferGeometry,
          T.MeshPhysicalMaterial
        >;
        const releaseGeom = () => {
          disposed++;
        };
        const releaseMap = () => {
          releasedTexture++;
        };
        hull.geometry.addEventListener("dispose", releaseGeom);
        hull.material.map!.addEventListener("dispose", releaseMap);
        model.setLoadout(rider.id, deck.id);
        const next = model.root.getObjectByName("board:" + deck.id)!;
        assert.ok(next);
        const replaced = previousBoard !== next;
        assert.equal(disposed, Number(replaced));
        assert.equal(releasedTexture, Number(replaced));
        hull.geometry.removeEventListener("dispose", releaseGeom);
        hull.material.map!.removeEventListener("dispose", releaseMap);
        assert.equal(
          model.root.children.filter((obj) => obj.name.startsWith("board:"))
            .length,
          1,
        );
        assert.equal(
          ["hair:tied", "hair:curls", "gear:hood"].filter(
            (k) => model.root.getObjectByName(k)!.visible,
          ).length,
          1,
        );
        model.setLoadout(rider.id, deck.id);
        assert.equal(next, model.root.getObjectByName("board:" + deck.id));
        for (const switchStance of [false, true]) {
          model.pose(
            { ...r, lean: 1, air: 1, switchStance },
            true,
            1 / 60,
            0.8,
            -1,
          );
          model.root.updateMatrixWorld();
          model.root.traverseVisible((obj) =>
            assert.ok(obj.matrixWorld.elements.every(Number.isFinite)),
          );
        }
        previousBoard = next;
      }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
});

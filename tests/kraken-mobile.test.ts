import test from "node:test";
import assert from "node:assert/strict";
import { Group, InstancedMesh, Mesh, Vector3 } from "three";
import { kraken } from "../src/surf/kraken";
import { powerRun } from "../src/surf/powers";
import { newRide } from "../src/surf/ride";

function encounter(compact: boolean) {
  const group = new Group();
  const battle = kraken(group, compact);
  const powers = powerRun();
  const rider = newRide(0, 0, 0);
  battle.enter(rider);
  return (t: number) => {
    rider.elapsed = t;
    battle.update(rider, powers, false);
    battle.render(rider);
    let triangles = 0;
    const deck: number[] = [];
    const rings: number[] = [];
    group.traverseVisible((mesh) => {
      if (!(mesh instanceof Mesh)) return;
      const {
        index,
        attributes: { position },
      } = mesh.geometry;
      const copies = mesh instanceof InstancedMesh ? mesh.count : 1;
      triangles += (copies * (index?.count ?? position.count)) / 3;
      if (
        mesh instanceof InstancedMesh &&
        mesh.geometry.type === "TorusGeometry"
      )
        rings.push(...mesh.instanceMatrix.array);
      if (
        mesh instanceof InstancedMesh ||
        !mesh.geometry.attributes.uv ||
        mesh.geometry.type !== "BufferGeometry"
      )
        return;
      // Each of the eight arms has 37 cross sections and three rounded end rings.
      const stride = position.count / (8 * 40);
      for (let j = 0; j < 3 * 40; j++) {
        const top = j * stride + (stride - 1) / 2;
        deck.push(
          ...new Vector3().fromBufferAttribute(position, top).toArray(),
        );
      }
    });
    return { triangles, deck, rings, state: battle.state };
  };
}
test("coarse pointers keep riding geometry and warning rings with fewer triangles", () => {
  const desktop = encounter(false),
    mobile = encounter(true);
  for (const t of [0, 0.8, 5, 6.45, 9.6]) {
    const full = desktop(t),
      small = mobile(t);
    assert.ok(small.triangles < full.triangles * 0.7);
    assert.equal(small.deck.length, 3 * 40 * 3);
    assert.deepEqual(small.deck, full.deck);
    if (t === 5) assert.equal(small.rings.length, 8 * 3 * 16);
    assert.deepEqual(small.rings, full.rings);
    assert.deepEqual(small.state, full.state);
  }
});

import { siteUnit } from "./layout";
import * as T from "three";
import { areasFor } from "./campus";
import { solarDistrict, solarSites } from "./solar";
import { cloudSide, isSpace } from "./industry";
import { facilities } from "./facilities";
import { facing, ground, turn } from "./terrain";
import type { Island } from "./layout";

// Street blocks between the cross roads at z = .38 and 2.14.
export function blockFor(i: Island, part: number) {
  if (part < 0 || part === 3) return -1;
  const id = i.company.id,
    side = cloudSide(id);
  if (solarDistrict(id, part)) return 3;
  if (
    part === 0 &&
    side === -1 &&
    ["GOOG", "MSFT", "CRWV", "ORCL"].includes(id)
  )
    return 3;
  if (part === 1 && side === 1) return 4;
  if (part < 3) return part;
  const label = areasFor(i.company)[part];
  if (
    id === "PLD" &&
    [
      "Solar installations",
      "Logistics warehouses",
      "Warehouse services",
    ].includes(label)
  )
    return 3;
  const sites = facilities(id).filter((v) => !v.startsWith("Data center"));
  if (side && label.startsWith("Data center ·")) return side < 0 ? 3 : 4;
  const index = sites.findIndex((n) => n === label);
  if (index >= 0 && !isSpace(id)) {
    if (!solarSites[id] && side !== -1 && index === 0) return 3;
    if (side !== 1 && index === (solarSites[id] || side === -1 ? 0 : 1))
      return 4;
  }
  if (index >= 0) return index % 3;
  const branch = i.company.aliases?.indexOf(label) ?? -1;
  if (branch >= 0) return branch % 3;
  return Array.from(label).reduce((sum, c) => sum + c.charCodeAt(0), 0) % 3;
}
export function placeBlock(
  group: T.Group,
  i: Island,
  part: number,
  workplace: boolean,
) {
  const block = blockFor(i, part);
  const unit = siteUnit(i);
  const [dx, dz] = turn(
    [[-1.59, 1.59, 0, -1.65, 1.65][block], block > 2 ? -0.87 : 1.25],
    facing(i),
  );
  group.position.set(
    i.x + dx * unit,
    (ground + (workplace ? 0.093 : 0.047)) * unit,
    i.z + dz * unit,
  );
  group.scale.setScalar(unit * (workplace ? 0.171 : block > 2 ? 0.254 : 0.238));
  group.rotation.y = facing(i);
}
// Keep the original index buffer so a late landmark load and a district
// change can be applied in either order without dropping neighboring faces.
export function openBlock(mesh: T.Mesh, block: number) {
  const data = mesh.userData;
  if ((data.open ?? -1) === block && !!data.loaded === !!data.applied) return;
  const geometry = mesh.geometry;
  const indices = geometry.index!;
  const original = data.original ?? (data.original = indices.array.slice());
  const cuts: [number, number][] = [];
  if (data.loaded) cuts.push(data.landmark);
  if (block === -2) cuts.push(...data.plots.slice(5));
  else if (block >= 0) cuts.push(data.plots[block]);
  let start = 0,
    write = 0;
  for (const [a, b] of cuts) {
    indices.array.set(original.subarray(start, a), write);
    write += a - start;
    start = b;
  }
  indices.array.set(original.subarray(start), write);
  geometry.setDrawRange(0, write + original.length - start);
  indices.needsUpdate = true;
  data.open = block;
  data.applied = data.loaded;
  const production = mesh.getObjectByName("production");
  if (production) production.visible = block !== 2;
  for (const k of [3, 4]) {
    const fans = mesh.getObjectByName("cooling" + k);
    if (fans) fans.visible = block !== k;
  }
}

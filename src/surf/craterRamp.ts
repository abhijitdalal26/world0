import * as T from "three";

// Local Z is measured from the vent. The approach is under water and
// tangent to the rising deck where the wave hands the board to the planks.
export const runway = { start: -12, end: -1.12, halfWidth: 1.12 };
export function deckAt(z: number) {
  const s = T.MathUtils.clamp(z - runway.start, 0, runway.end - runway.start);
  const q = Math.min(s, 4);
  return { height: -0.24 + 0.105 * q * q + 0.84 * (s - q), slope: 0.21 * q };
}

export function timberRamp() {
  const group = new T.Group();
  const wood = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.68 });
  const planks = 44;
  const batch = new T.InstancedMesh(new T.BoxGeometry(), wood, 360);
  const block = new T.Object3D(),
    tone = new T.Color();
  let count = 0;
  function beam(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    pitch: number,
    color: number,
    bank = 0,
  ) {
    block.position.set(x, y, z);
    block.scale.set(w, h, d);
    block.rotation.set(-pitch, 0, bank);
    block.updateMatrix();
    batch.setMatrixAt(count, block.matrix);
    batch.setColorAt(count++, tone.set(color));
  }
  const step = (runway.end - runway.start) / planks;
  for (let i = 0; i < planks; i++) {
    const z = runway.start + (i + 0.5) * step,
      { height, slope } = deckAt(z);
    const pitch = Math.atan(slope),
      length = step * Math.hypot(1, slope);
    const w = runway.halfWidth;
    beam(
      0,
      height - 0.045,
      z,
      2 * w + 0.04 * Math.sin(i * 53),
      0.08,
      length - 0.012,
      pitch,
      [0x955b36, 0xbe8553, 0xbc7942, 0x99552e, 0xd2975b][i % 5],
    );
    for (const side of [-1, 1]) {
      beam(
        side * (w - 0.095),
        height + 0.009,
        z,
        0.115,
        0.018,
        length - 0.015,
        pitch,
        i % 7 < 3 ? 0xf6cc53 : 0x352c29,
      );
      beam(
        side * 0.78,
        height - 0.153,
        z,
        0.11,
        0.17,
        length + 0.015,
        pitch,
        0x563626,
      );
      if (i % 5 === 2) {
        beam(
          side * 1.07,
          height * 0.5 - 0.2,
          z,
          0.105,
          height + 0.84,
          0.105,
          0,
          0x503326,
        );
        beam(side * 1.07, height + 0.18, z, 0.118, 0.082, 0.118, 0, 0xf5c050);
        if (height > 1)
          beam(
            side * 0.68,
            height - 0.6,
            z,
            0.081,
            1.1,
            0.085,
            0,
            0x70412b,
            side * 0.81,
          );
      }
    }
  }
  batch.count = count;
  group.add(batch);
  // Painted launch arrows follow the pitch of the timber.
  for (const z of [-8.15, -5.2, -2.15]) {
    const arrow = new T.Group();
    const { height, slope } = deckAt(z);
    arrow.position.set(0, height + 0.034, z);
    arrow.rotation.x = -Math.atan(slope);
    for (const side of [-1, 1]) {
      const paint = new T.Mesh(
        new T.BoxGeometry(0.76, 0.012, 0.13),
        new T.MeshBasicMaterial({ color: 0xffefb7 }),
      );
      paint.position.x = side * 0.31;
      paint.rotation.y = side * 0.55;
      arrow.add(paint);
    }
    group.add(arrow);
  }
  return group;
}

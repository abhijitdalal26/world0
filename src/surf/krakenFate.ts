import * as T from "three";

const { sin, cos, PI } = Math;
const smooth = T.MathUtils.smoothstep;

// One draw call per active burst. Each droplet follows a seeded arc. Its
// long axis follows velocity, shrinking to a bead at the apex.
export function krakenSpray(parent: T.Group, count: number) {
  const drops = new T.InstancedMesh(
    new T.IcosahedronGeometry(1),
    new T.MeshBasicMaterial({
      color: 0xccf7ff,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
    count,
  );
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage);
  drops.frustumCulled = false;
  drops.visible = false;
  parent.add(drops);
  const particle = new T.Object3D();
  return function spray(age: number, twin: boolean) {
    drops.visible = age >= 0 && age < 2;
    if (!drops.visible) return;
    drops.count = 0;
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996;
      const t = age - 0.21 * (1 + sin(19 * i));
      const life = 1.1 + 0.42 * cos(41 * i);
      if (t < 0 || t >= life) continue;
      const speed = 1.7 + 1.3 * sin(53 * i);
      const radius = (twin ? 0.38 : 2.55) + t * speed;
      const width = (0.055 + 0.032 * cos(37 * i)) * (1 - t / life);
      const vy = 5 * (life - 2 * t);
      particle.position.set(
        radius * sin(a) + (twin ? (i % 2 ? -11 : 11) : 0),
        0.08 + 5 * t * (life - t),
        radius * cos(a) + (twin ? 9 : 0),
      );
      particle.scale.set(width, width * (1 + Math.abs(vy) * 0.55), width);
      particle.rotation.set(Math.atan2(speed, vy), a, 0, "YXZ");
      particle.updateMatrix();
      drops.setMatrixAt(drops.count++, particle.matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
  };
}

export function krakenFate(
  root: T.Group,
  head: T.Group,
  arms: T.Group,
  compact = false,
) {
  const burst = krakenSpray(root, compact ? 192 : 320);
  // Keep the wake in water space while the creature rolls under it.
  const wake = new T.InstancedMesh(
    new T.IcosahedronGeometry(1),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      opacity: 0.77,
    }),
    compact ? 168 : 280,
  );
  wake.instanceMatrix.setUsage(T.DynamicDrawUsage);
  wake.visible = wake.frustumCulled = false;
  const tint = new T.Color(),
    bubble = new T.Object3D();
  for (let i = 0; i < wake.count; i++)
    wake.setColorAt(i, tint.set(i % 3 ? 0xa4f4ff : 0xffffff));
  root.add(wake);

  function update(age: number, after: number, defeated: boolean) {
    const dying = defeated && after >= 0;
    root.visible = !dying || after < 6.9;
    if (!root.visible) return;
    const sink = dying ? smooth(after, 1.12, 4.8) : 0;
    const emergence = smooth(age, 0, 1.48);
    const rise = 1 - emergence;
    head.visible = arms.visible = !dying || after < 4.8;
    const recoil = dying ? sin(PI * smooth(after, 0.31, 1.76)) : 0;
    head.position.y =
      -5.86 * rise +
      0.35 * sin(PI * smooth(age, 1.1, 2.07)) +
      0.55 * recoil -
      9 * sink;
    arms.position.y = -5.86 * rise - 9 * sink;
    head.rotation.set(
      -0.16 * rise - 0.14 * recoil + 0.23 * sink,
      -0.15 * sink,
      0.46 * sink,
    );
    burst(dying ? after - 2.2 : age - 0.14, false);

    // When the head breaks the waterline a crest races out from the
    // center, crossing the inward spiral. Reuse part of the wake budget.
    const t = dying ? after : age;
    const collapse = dying
      ? smooth(t, 2.28, 2.8) * (1 - smooth(t, 4.18, 5.45))
      : 0;
    const opacity = dying
      ? smooth(t, 0.2, 2.3) * (1 - smooth(t, 4.75, 6.9))
      : smooth(t, 0, 0.51) * (1 - smooth(t, 1.12, 2.8));
    wake.visible = opacity > 0;
    if (!wake.visible) return;
    wake.material.opacity = 0.83 * opacity;
    for (let i = 0; i < wake.count; i++) {
      const u = (i * 0.618034 + t * 0.245) % 1;
      const angle = (2 * PI * (i % 5)) / 5 + 4 * u + 0.16 * sin(i * 21) + t;
      const crest = i % 3 === 0 ? collapse : 0;
      const radius =
        T.MathUtils.lerp(
          dying ? 7 - 6.8 * u : 2.3 + 4 * u,
          2.32 + (t - 2.28) * 3.5,
          crest,
        ) +
        0.4 * cos(i * 11);
      const size = (0.066 + 0.045 * cos(i * 8.3)) * sin(PI * u);
      bubble.position.set(
        radius * sin(angle),
        0.055 +
          0.055 * sin(t * 7 + i) +
          crest * (0.17 + 0.09 * cos(i * 15 + t * 9)),
        radius * cos(angle),
      );
      bubble.rotation.y = angle;
      if (i % 4)
        bubble.scale.set(
          size * (4 + 2 * crest),
          size * (0.61 + crest),
          size * 1.29,
        );
      else bubble.scale.setScalar(size);
      bubble.updateMatrix();
      wake.setMatrixAt(i, bubble.matrix);
    }
    wake.instanceMatrix.needsUpdate = true;
  }
  return { update };
}

import * as T from "three";

// One continuous eroded outcrop per existing collision volume. Each ledge
// shares a ring of vertices, so even steep overhangs have no cracks.
export function outcrop(
  x: number,
  z: number,
  h: number,
  stone: number,
  profile: number[],
  green: boolean,
) {
  const sides = 18,
    positions: number[] = [],
    indices: number[] = [],
    colors: number[] = [];
  const strata = [
    [-0.85, 1.02],
    [-0.12, 1],
    [0.05, 0.93],
    [0.16, 0.86],
    [0.21, 0.95],
    [0.32, 0.94],
    [0.42, 0.86],
    [0.46, 0.9],
    [0.62, 0.79],
    [0.67, 0.8],
    [0.77, 0.67],
    [0.9, 0.57],
    [0.97, 0.44],
    [1, 0.24],
    [1.015, 0],
  ];
  const c = new T.Color(),
    moss = new T.Color(green ? 0x527c39 : 0x78834b),
    wet = new T.Color(0x203339);
  const seed = profile[2] * 19;
  for (let j = 0; j < strata.length; j++) {
    const [level, span] = strata[j];
    for (let i = 0; i < sides; i++) {
      const a = (i * 2 * Math.PI) / sides;
      const seam = Math.sin(3 * a + seed) + 0.45 * Math.sin(7 * a - seed);
      const chip = Math.sin(13 * i + 17 * j + seed);
      // Prevailing erosion cuts a broad notch on one side and leaves a
      // sloped, windward crown. Keep the section continuous across the seam.
      const wind = Math.cos(a + seed);
      const ledge = Math.max(0, level);
      const notch = Math.max(0, Math.sin(2 * a + seed + 0.68 * level));
      const width =
        1 - 0.25 * notch ** 4 - 0.23 * ledge * profile[3] + 0.14 * wind;
      const radius = span * width * (1.85 + 0.19 * seam + 0.067 * chip);
      const lift = level > 0 ? level * h : level;
      const tilt = 0.11 * seam + (0.1 + 0.26 * profile[4]) * wind;
      const y = Math.min(
        1.08 * h,
        lift +
          span * (0.012 * chip + tilt * (0.28 + 0.88 * ledge) * Math.sqrt(h)),
      );
      const dx = radius * Math.cos(a) + ledge * 1.2 * (profile[0] - 0.5);
      const dz =
        (0.77 + 0.24 * profile[5]) * radius * Math.sin(a) +
        ledge * 1.1 * (profile[1] - 0.5);
      const fit = 2.09 / Math.max(2.09, Math.hypot(dx, dz));
      positions.push(x + dx * fit, y, z + dz * fit);
      const band =
        0.71 + 0.23 * profile[j % 6] + 0.19 * chip + 0.14 * seam - 0.23 * notch;
      c.setHex(stone).multiplyScalar(band);
      c.lerp(wet, 0.67 * (1 - T.MathUtils.smoothstep(y, 0.06, 0.58)));
      if (level > 0.6)
        c.lerp(
          moss,
          T.MathUtils.smoothstep(level + 0.15 * seam + 0.12 * chip, 0.72, 1) *
            (green ? 0.98 : 0.62),
        );
      colors.push(c.r, c.g, c.b);
      if (!j) continue;
      const k = j * sides + i,
        b = j * sides + ((i + 1) % sides);
      indices.push(k - sides, k, b - sides);
      if (j < strata.length - 1) indices.push(b - sides, k, b);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  const rock = geo.toNonIndexed();
  rock.computeVertexNormals();
  return rock;
}

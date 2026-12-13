import * as T from "three";
import { sectors, type Island, type Pt } from "./layout";

// Sample the support line of every coast. The convex shelf stays inside
// the separated sector envelopes, including on alternative metric layers.
export function coastline(group: Island[]): Pt[] {
  return Array.from({ length: 80 }, (_, k) => {
    const angle = (2 * Math.PI * k) / 80;
    const u = Math.cos(angle),
      v = Math.sin(angle);
    const edge = group.reduce((a, b) =>
      a.x * u + a.z * v + a.outer > b.x * u + b.z * v + b.outer ? a : b,
    );
    return [edge.x + u * (edge.outer + 1.45), edge.z + v * (edge.outer + 1.45)];
  });
}
export function shelves(islands: Island[]) {
  const xyz: number[] = [],
    fade: number[] = [],
    indices: number[] = [];
  for (const sector of sectors) {
    const group = islands.filter((i) => i.company.sector === sector);
    if (!group.length) continue;
    const coast = coastline(group);
    const x = group.reduce((s, i) => s + i.x, 0) / group.length;
    const z = group.reduce((s, i) => s + i.z, 0) / group.length;
    const center = fade.length;
    xyz.push(x, 0.002, z);
    fade.push(0.24);
    for (const [u, v] of coast) {
      const d = Math.hypot(u - x, v - z);
      for (const [distance, alpha] of [
        [-0.95, 0.24],
        [-0.18, 0.36],
        [0, 0.62],
        [0.42, 0],
      ]) {
        xyz.push(
          u + ((u - x) * distance) / d,
          0.002,
          v + ((v - z) * distance) / d,
        );
        fade.push(alpha);
      }
    }
    for (let j = 0; j < coast.length; j++) {
      const a = center + 1 + j * 4,
        b = center + 1 + ((j + 1) % coast.length) * 4;
      indices.push(center, b, a);
      for (let n = 0; n < 3; n++)
        indices.push(a + n, b + n, a + n + 1, b + n, b + n + 1, a + n + 1);
    }
  }
  const g = new T.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("alpha", new T.Float32BufferAttribute(fade, 1));
  return new T.Mesh(
    g,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      uniforms: { opacity: { value: 0 }, night: { value: 0 } },
      vertexShader:
        "attribute float alpha; varying float a; void main(){a=alpha;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "uniform float opacity,night; varying float a; void main(){gl_FragColor=vec4(mix(vec3(.33,.94,.83),vec3(.1,.43,.53),night),opacity*a);}",
    }),
  );
}

import { polarWeight } from "./polar";
import * as T from "three";
import { random, siteUnit, type Island } from "../layout";
import { Model, facing, turn } from "../terrain";
import { shoreHeight } from "./mapRider";

// One shared low-poly tree. Its local +Z axis bends towards the water.
function palmGeometry() {
  const model = new Model();
  const { sin, cos, PI } = Math;
  const ring = (j: number, k: number) => {
    const t = j / 8,
      a = (k * PI) / 3,
      radius = 0.042 - 0.02 * t + 0.01 * (1 - t) ** 9;
    return [radius * cos(a), t - 0.048, radius * sin(a) + 0.23 * t * (2 - t)];
  };
  for (let j = 0; j < 8; j++) {
    const bark = ["#795337", "#916546", "#a47551", "#865e40"][j % 4];
    for (let k = 0; k < 6; k++) {
      const a = ring(j, k),
        b = ring(j + 1, k + 1);
      model.triangle(a, ring(j + 1, k), b, bark);
      model.triangle(a, b, ring(j, k + 1), bark);
    }
  }
  // Fold each leaf about its arching central rib. The little gaps between
  // successive pairs of leaflets break up the silhouette against the sky.
  for (let j = 0; j < 12; j++) {
    const high = j >= 7;
    const angle = j * 2.4 + 0.13 * sin(j * 5);
    const x = sin(angle),
      z = cos(angle);
    const length = (high ? 0.36 : 0.53) + 0.069 * sin(j * 4);
    const greens = high
      ? ["#6fa13c", "#8abb43", "#539543"]
      : ["#237447", "#368942", "#508c37", "#176244"];
    const point = (t: number, side = 0) => {
      const width = 0.081 * sin(t * PI) * side * (1 + 0.16 * sin(33*t+j+side));
      const curve = width + 0.068 * sin(j * 3.7) * t * t;
      const h =
        0.942 +
        ((high ? 0.81 : 0.49) + 0.085 * cos(j * 2.7)) * t -
        0.74 * t * t;
      return [
        x * t * length + z * curve,
        h - Math.abs(width) * (0.72 + 0.21 * cos(j+side)) + side*0.016*sin(5*t+j),
        0.23 + z * t * length - x * curve,
      ];
    };
    for (const side of [-1, 1]) {
      for (let k = 0; k < 7; k++) {
        const t = k / 7;
        const a = point(t),
          b = point(t + 1 / 7);
        // Leaflets fold toward the ground and splay toward the tip.
        const c = point(t + 1 / 7, side);
        const color =
          greens[(j + Number(side > 0) + Number(k > 4)) % greens.length];
        if (k < 6) model.triangle(a, b, c, color);
        if (k > 0) model.triangle(a, c, point(t + 0.044, side), color);
      }
    }
  }
  const fruit = new T.IcosahedronGeometry(1);
  for (let j = 0; j < 3; j++) {
    model.solid(
      fruit,
      sin(j * 2.1) * 0.054,
      0.889,
      0.23 + cos(j * 2.1) * 0.054,
      0.046,
      0.058,
      0.046,
      j ? "#907031" : "#af8835",
      j,
    );
  }
  fruit.dispose();
  // A small rosette of beach grass hides the join on sloping sand.
  for (let j = 0; j < 12; j++) {
    const a = j * 2.4,
      x = sin(a),
      z = cos(a);
    const h = 0.1 + 0.05 * sin(j * 5);
    const root = [0, -0.027, 0],
      tip = [0.15 * x, h, 0.15 * z];
    for (const s of [-1, 1]) {
      model.triangle(
        root,
        tip,
        [0.064 * x + 0.034 * s * z, h * 0.82, 0.064 * z - 0.034 * s * x],
        s > 0 ? "#93c540" : "#579c40",
      );
    }
  }
  return model.mesh().geometry;
}

export function palmSites(i: Island) {
  const sites: T.Matrix4[] = [];
  const unit = siteUnit(i);
  if (unit < 0.4) return sites;
  const rand = random(i.seed ^ 0xaff3);
  const rotation = facing(i);
  const count = Math.min(11, Math.ceil(i.r * 1.35));
  const stride = i.points.length / count;
  const phase = rand() * stride;
  for (let cluster = 0; cluster < count; cluster++) {
    const k = Math.floor(phase + stride * (cluster + 0.45 * rand()));
    const pair = rand() < 0.59;
    const size = Math.min(unit, 1.2) * (0.85 + 0.45 * rand());
    for (let j = 0; j <= Number(pair); j++) {
      const [ax, az] = i.points[(k + j) % i.points.length];
      const [bx, bz] = i.points[(k + j + 1) % i.points.length];
      const dx = (ax + bx) * 0.5,
        dz = (az + bz) * 0.5;
      const [u, v] = turn([dx / unit, dz / unit], -rotation);
      // Keep off narrow inlets, the campus perimeter and the timber wharf.
      if (Math.hypot(dx, dz) < i.r * 0.96 || (v > 0 && Math.abs(u) < 1.1))
        continue;
      const f = 0.943 + 0.012 * rand();
      const height = size * (j ? 0.68 : 1);
      const lean = (pair ? (j ? -1 : 1) * 0.89 : 0) + (rand() - 0.5) * 0.9;
      const tree = new T.Matrix4().makeRotationY(Math.atan2(dx, dz) + lean);
      tree.scale(new T.Vector3(height, height, height));
      tree.setPosition(i.x + dx * f, shoreHeight(f) * unit, i.z + dz * f);
      sites.push(tree);
    }
  }
  return sites;
}

export function beachPalms() {
  const material = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    flatShading: true,
  });
  const rider = { value: new T.Vector2() };
  const breeze = { value: 0 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.rider = rider;
    shader.uniforms.breeze = breeze;
    shader.vertexShader =
      `uniform vec2 rider;
      uniform float breeze;
      varying float coverage;
      varying vec2 leafLight;
      ` +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      vec2 root = instanceMatrix[3].xz;
      float phase = dot(root, vec2(2.7, 1.3));
      float wind = sin(phase + breeze * 1.45) + 0.33 * sin(phase + breeze * 3.1);
      transformed.x += wind * 0.026 * smoothstep(0.1, 1.1, position.y);
      float leaflet = smoothstep(0.06,0.46,length(position.xz-vec2(0.,.23))) * smoothstep(.42,.68,position.y);
      leafLight=vec2(leaflet,.5+.5*sin(phase));
      transformed.y += leaflet * .019 * sin(4.1*breeze+phase+position.x*4.+position.z*6.);
      // Cut away trees crossing the chase camera's sightline, including on foot.
      vec2 arm = cameraPosition.xz - rider;
      vec2 toTree = root - rider;
      float along = dot(arm, toTree) / max(0.001, dot(arm, arm));
      float clearance = length(toTree - min(along, 1.) * arm);
      float occlusion = smoothstep(0., 0.08, along) * (1. - smoothstep(0.34, 0.64, clearance));
      coverage = (1. - occlusion) * (1. - smoothstep(15., 19., length(toTree)));
      `,
      );
    shader.fragmentShader =
      "varying vec2 leafLight;varying float coverage;\n" +
      shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        diffuseColor.rgb*=mix(vec3(.74,.87,.86),vec3(1.22,1.13,.86),leafLight.y);
        diffuseColor.rgb*=.81+.42*leafLight.x;
        if(!gl_FrontFacing) diffuseColor.rgb+=vec3(.054,.091,.012)*leafLight.x;
      `).replace(
        "#include <clipping_planes_fragment>",
        `
        #include <clipping_planes_fragment>
        if (coverage < 1. && coverage <= fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(0.06711,0.00584))))) discard;
      `,
      );
  };
  const mesh = new T.InstancedMesh(palmGeometry(), material, 192);
  mesh.name = "Beach palms";
  mesh.visible = false;
  mesh.castShadow = mesh.receiveShadow = true;
  const cache = new WeakMap<Island, T.Matrix4[]>();
  let previous: Island[] | undefined;
  function update(nearby: Island[], x: number, z: number, time: number) {
    rider.value.set(x, z);
    breeze.value = time;
    if (previous !== nearby) {
      previous = nearby;
      mesh.count = 0;
      for (const i of nearby) {
        if (polarWeight(i.x,i.z) > 0.16) continue;
        if (Math.hypot(x - i.x, z - i.z) > i.outer + 21) continue;
        let sites = cache.get(i);
        if (!sites) {
          sites = palmSites(i);
          cache.set(i, sites);
        }
        for (const tree of sites) {
          const e = tree.elements;
          if (
            Math.hypot(x - e[12], z - e[14]) > 21 ||
            mesh.count >= mesh.instanceMatrix.count
          )
            continue;
          mesh.setMatrixAt(mesh.count++, tree);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
    mesh.visible = mesh.count > 0;
  }
  return { mesh, update };
}

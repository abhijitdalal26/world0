import * as T from "three";
import { Model } from "./terrain";

const lensHeight = 1.425;
const iron = "#19384b",
  ivory = "#fff7dc",
  vermilion = "#ec4232",
  brass = "#f6b543";

// Bake the masonry, ironwork and copper roof into one shadow-casting mesh.
function tower() {
  const m = new Model();
  function tier(
    bottom: number,
    top: number,
    radius: number,
    color: string,
    upper = radius,
  ) {
    const shape = new T.CylinderGeometry(upper, radius, top - bottom, 20);
    m.solid(shape, 0, (top + bottom) / 2, 0, 1, 1, 1, color);
    shape.dispose();
  }
  tier(-0.015, 0.047, 0.392, "#698891");
  tier(0.047, 0.075, 0.355, "#acbab7");
  tier(0.075, 0.14, 0.288, iron, 0.259);
  tier(0.14, 0.17, 0.271, "#47626c");
  tier(0.17, 0.43, 0.247, ivory, 0.227);
  tier(0.43, 0.62, 0.227, vermilion, 0.212);
  tier(0.62, 0.82, 0.212, ivory, 0.196);
  tier(0.82, 1.01, 0.196, vermilion, 0.181);
  tier(1.01, 1.12, 0.181, ivory, 0.172);
  // The keeper's entrance faces the channel.
  m.box(0, 0.244, 0.245, 0.143, 0.221, 0.031, "#aa7738");
  m.box(0, 0.24, 0.265, 0.111, 0.211, 0.018, iron);
  m.box(0.033, 0.215, 0.276, 0.015, 0.015, 0.017, brass);
  m.box(0, 0.291, 0.276, 0.07, 0.048, 0.009, "#88dce0");
  m.box(0, 0.363, 0.267, 0.169, 0.024, 0.09, iron);
  m.box(0, 0.092, 0.316, 0.18, 0.04, 0.1, "#d4c6ab");
  m.box(0, 0.129, 0.29, 0.18, 0.035, 0.076, "#e2d0b8");
  // Rounded portholes set into the white band.
  const port = new T.CylinderGeometry(1, 1, 1, 12).rotateX(Math.PI / 2);
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    for (const r of [0.203, 0.214]) {
      const d = r === 0.203 ? 0.051 : 0.037;
      m.solid(
        port,
        r * Math.sin(a),
        0.725,
        r * Math.cos(a),
        d,
        d,
        0.02,
        r === 0.203 ? brass : iron,
        a,
      );
    }
  }
  port.dispose();
  tier(1.115, 1.19, 0.185, "#455c66", 0.296);
  tier(1.19, 1.23, 0.31, iron);
  tier(1.23, 1.245, 0.303, brass);
  tier(1.245, 1.31, 0.179, vermilion);
  tier(1.31, 1.335, 0.189, iron);
  for (let k = 0; k < 16; k++) {
    const a = (k * Math.PI) / 8,
      x = Math.sin(a),
      z = Math.cos(a);
    m.box(0.285 * x, 1.3, 0.285 * z, 0.012, 0.12, 0.012, iron, a);
    const mid = a + Math.PI / 16;
    for (const y of [1.296, 1.36])
      m.box(
        0.28 * Math.sin(mid),
        y,
        0.28 * Math.cos(mid),
        0.114,
        0.012,
        0.012,
        iron,
        mid,
      );
    if (k % 2)
      m.box(0.155 * x, lensHeight, 0.155 * z, 0.018, 0.208, 0.018, iron, a);
  }
  tier(1.52, 1.55, 0.2, iron);
  tier(1.55, 1.578, 0.215, "#b52628");
  tier(1.578, 1.711, 0.212, vermilion, 0.038);
  tier(1.711, 1.75, 0.04, iron);
  tier(1.75, 1.831, 0.018, brass, 0.003);
  return m.mesh();
}

// Local coordinates of the open, grassy headland on Alphabet island.
export function lighthouse(city: T.Object3D) {
  const house = tower();
  house.name = "Channel lighthouse";
  house.position.set(5.45, 0, -0.03);
  house.rotation.y = 1.12;
  city.add(house);
  const lens = new T.Mesh(
    new T.CylinderGeometry(0.139, 0.139, 0.19, 16),
    new T.MeshLambertMaterial({ color: 0xffcb68, emissive: 0xffde83 }),
  );
  lens.position.y = lensHeight;
  house.add(lens);

  // A flared shaft of light, tapered with distance and feathered towards
  // its silhouette. No dynamic lights or additional shadow passes.
  const power = { value: 0 };
  const additive = {
    uniforms: { power },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  };
  const cone = new T.CylinderGeometry(1.05, 0.082, 11, 40, 1, true);
  cone.translate(0, 5.5, 0).rotateX(Math.PI / 2);
  const beam = new T.Mesh(
    cone,
    new T.ShaderMaterial({
      ...additive,
      vertexShader: `
      varying float along;
      varying vec3 surface;
      varying vec3 eye;
      void main(){
        along=position.z/11.;
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz;
        surface=normalMatrix*normal;
        gl_Position=projectionMatrix*p;
      }`,
      fragmentShader: `
      uniform float power;
      varying float along;
      varying vec3 surface;
      varying vec3 eye;
      void main(){
        float edge=clamp(dot(normalize(eye),normalize(surface)),0.,1.);
        float glow=smoothstep(0.,.62,edge)*(.32+.68*edge);
        float falloff=pow(max(0.,1.-along),1.65);
        gl_FragColor=vec4(1.,.87,.51,power*glow*falloff*.68);
      }`,
    }),
  );
  beam.name = "Sweeping beam";
  beam.position.y = lensHeight;
  beam.rotation.order = "YXZ";
  beam.rotation.x = 0.085;
  // Camera-facing halo, including a fine glint when the light sweeps by.
  const halo = new T.Mesh(
    new T.PlaneGeometry(1.28, 1.28),
    new T.ShaderMaterial({
      ...additive,
      vertexShader: `
      varying vec2 offset;
      varying float glint;
      void main(){
        offset=uv*2.-1.;
        vec4 center=modelViewMatrix[3];
        float scale=length(modelViewMatrix[0].xyz);
        vec3 toEye=isOrthographic?vec3(0.,0.,1.):normalize(-center.xyz);
        glint=pow(max(0.,dot(toEye,normalize(modelViewMatrix[2].xyz))),32.);
        center.xy+=position.xy*scale;
        center.z+=.2*scale;
        gl_Position=projectionMatrix*center;
      }`,
      fragmentShader: `
      uniform float power;
      varying vec2 offset;
      varying float glint;
      void main(){
        float r=length(offset);
        float glow=exp(-r*r*6.)*(1.-smoothstep(.64,1.,r));
        float ray=exp(-abs(offset.y)*48.)*(1.-abs(offset.x));
        gl_FragColor=vec4(1.,.71,.25,power*(glow*(.57+.38*glint)+ray*glint*.7));
      }`,
    }),
  );
  // Only the physical tower participates in the walking and camera probes.
  beam.raycast = halo.raycast = () => {};
  beam.add(halo);
  house.add(beam);

  function update(seconds: number, night: number) {
    power.value = night;
    lens.material.emissiveIntensity = 0.24 + night * 1.85;
    beam.visible = night > 0.005;
    beam.rotation.y = seconds * ((2 * Math.PI) / 8);
  }
  update(0, 0);
  return update;
}

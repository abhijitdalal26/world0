import * as T from "three";
export type Lighting = "Day" | "Sunset" | "Night" | "Auto";
export function phase(mode: Lighting, seconds: number) {
  if (mode !== "Auto") return mode === "Day" ? 0 : mode === "Sunset" ? 1 : 2;
  // Noon at entry. One complete solar cycle every twenty minutes.
  return 1 - Math.cos((seconds * Math.PI) / 600);
}
export function illumination(
  sun: T.DirectionalLight,
  ambient: T.HemisphereLight,
) {
  let mode: Lighting = "Auto",
    start = 0,
    level = 0;
  const glow = { value: 0 },
    warm = { value: 0 };
  const key = [0xfff5df, 0xffad60, 0x91baff].map((n) => new T.Color(n));
  const fill = [0xf5fbff, 0xe6b7a7, 0x789bee].map((n) => new T.Color(n));
  const ground = [0xd7e5f5, 0xed9872, 0x35477c].map((n) => new T.Color(n));
  const facades = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  facades.onBeforeCompile = (shader) => {
    shader.uniforms.glow = glow;
    shader.vertexShader =
      "varying vec3 localPt;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nlocalPt=position;",
      );
    shader.fragmentShader =
      "varying vec3 localPt;uniform float glow;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
 vec3 p=localPt;
 vec3 tint=diffuseColor.rgb;
 float horizontal=abs(p.x)<2.52?min(min(abs(p.z+2.1),abs(p.z-.38)),abs(p.z-2.14)):10.;
 float vertical=abs(p.z)<2.23?min(abs(abs(p.x)-2.28),abs(abs(p.x)-.89)):10.;
 float road=min(horizontal,vertical);
 if(p.y<.05 && road<.13){
 float lamp=step(.082,road)*step(.84,fract((horizontal<vertical?p.x:p.z)*2.4));
 outgoingLight+=vec3(1.,.52,.1)*glow*(lamp+.06);
 }
 if(p.y>.085 && abs(p.x)<2.24 && p.z<1.55 && p.z> -2.08 && tint.b>tint.g && tint.b>tint.r*1.17 && tint.b>.06){
 vec2 grid=vec2((p.x+p.z)*7.,p.y*7.);
 float seed=fract(sin(dot(floor(grid),vec2(14.13,64.21)))*4368.75);
 vec2 edge=abs(fract(grid)-.5);
 float mask=(1.-smoothstep(.28,.39,edge.x))*(1.-smoothstep(.19,.3,edge.y));
 outgoingLight+=glow*mask*step(.36,seed)*mix(vec3(.28,.78,1.),vec3(1.,.58,.16),step(.55,seed));
 }
 if(tint.r>.85&&tint.g>.45&&tint.b<.32&&p.y>.55) outgoingLight+=vec3(1.,.63,.14)*glow;
 #include <opaque_fragment>`,
      );
  };
  return {
    glow,
    warm,
    facades,
    choose(next: Lighting) {
      mode = next;
      start = performance.now() / 1000;
    },
    update(now: number, dt: number, reduced: boolean, cruise = false) {
      const target = cruise ? 1 : phase(mode, now - start);
      level =
        reduced || Math.abs(level - target) < 0.002
          ? target
          : T.MathUtils.lerp(level, target, 1 - Math.exp(-dt * 5.6));
      const k = level > 1 ? 1 : 0,
        f = level - k;
      sun.color.lerpColors(key[k], key[k + 1], f);
      ambient.color.lerpColors(fill[k], fill[k + 1], f);
      ambient.groundColor.lerpColors(ground[k], ground[k + 1], f);
      sun.intensity = 2.15 - level * 0.84;
      ambient.intensity = 1.84 - level * 0.61;
      glow.value = T.MathUtils.smoothstep(level, 0.72, 1.95);
      warm.value = 1 - Math.abs(level - 1);
      return mode === "Auto" || level !== target;
    },
  };
}

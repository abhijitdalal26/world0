import type { TubeSection } from "./stuntRuns";
import * as T from "three";
import { primaryPhase, surface, swells, type Ride } from "./ride";
import { waveCode } from "./waveShader";
import { waterNoise } from "./waterLight";

type Depth = (x: number, z: number) => number;
const columns = 84,
  rows = 56;
const smooth = T.MathUtils.smoothstep;

// A breaking section follows the incoming primary swell. Once launched it has a
// fixed course and speed. The player is free to miss it or turn out early.
export function mapBarrel(
  ocean: T.ShaderMaterial,
  depth: Depth,
  scale: number,
  height: number,
  windowSize: number,
  random = Math.random,
) {
  const state = {
    cover: 0,
    side: 1,
    approaching: false,
    big: false,
    exitBoost: 0,
    deep: false,
  };
  // Height, aperture and length. Share the same profile between the shell,
  // spray and board so a wider wave really does give a wider line to ride.
  const profile = new T.Vector3(1, 1, 15);
  const normal = new T.Vector2(),
    tangent = new T.Vector2();
  const start = new T.Vector2(),
    center = new T.Vector2();
  const target = new T.Vector3();
  const geometry = new T.PlaneGeometry(1, 1, columns, rows);
  const sections = new T.BufferAttribute(
    new Float32Array((columns + 1) * (rows + 1) * 3),
    3,
  ).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("section", sections);
  const storm = ocean.uniforms.storm ?? { value: new T.Vector3(0, 0, 1) };
  const mat = new T.ShaderMaterial({
    defines: ocean.defines.WATER_TILE ? { WATER_TILE: 1 } : {},
    uniforms: {
      waterTile: ocean.uniforms.waterTile,
      storm,
      t: ocean.uniforms.t,
      depthMask: ocean.uniforms.depthMask,
      origin: ocean.uniforms.origin,
      rider: ocean.uniforms.rider,
      haze: ocean.uniforms.haze,
      warm: ocean.uniforms.warm,
      night: ocean.uniforms.night,
      across: { value: normal },
      flame: { value: 0 },
      profile: { value: profile },
      target: { value: target },
    },
    side: T.DoubleSide,
    transparent: true,
    forceSinglePass: true,
    depthWrite: false,
    vertexShader: `
      attribute vec3 section;
      uniform vec2 across,origin;
      uniform vec4 rider;
      uniform sampler2D depthMask;
      uniform float t;
      uniform vec3 profile,storm;
      varying vec3 world;
      varying vec2 sheet;
      varying float rise;
      vec2 arc(vec2 a,vec2 b,vec2 c,vec2 d,float u){
        float v=1.-u;
        return v*v*v*a+3.*v*v*u*b+3.*v*u*u*c+u*u*u*d;
      }
      void main(){
        // Roll back underneath the lip to form a hollow cross section.
        // The root stays behind the rider as an unbroken shoulder forms.
        float u=1.-uv.y;
        vec2 p;
        if(u<.5) p=arc(vec2(-3.25,-.08),vec2(-1.65,.1),vec2(-.47,3.3),vec2(1.01,1.04),2.*u);
        else if(u<.625) p=arc(vec2(1.01,1.04),vec2(1.31,.58),vec2(1.03,.54),vec2(.88,.93),8.*(u-.5));
        else p=arc(vec2(.88,.93),vec2(.19,2.38),vec2(-1.42,1.86),vec2(-1.04,-.08),(u-.625)/.375);
        float energy=section.z;
        // The shoulder stands up before it pitches forward. Collapse
        // onto the wall at the ends, leaving both exits open underneath.
        float curl=smoothstep(.40,.88,energy);
        float reach=mix(min(p.x,-1.+.17*p.y),p.x,curl);
        vec2 point=section.xy+across*(profile.y*reach-1.75*(1.-energy));
        vec2 p0=point/${scale};
        float h=0.,phase=0.;vec2 slope=vec2(0.);
        ${waveCode}
        float wet=texture2D(depthMask,(point-origin)/${windowSize.toFixed(1)}+.5).r;
        float nearRide=1.-smoothstep(9.,12.,distance(point,rider.xy));
        rise=p.y*profile.x*energy*smoothstep(.23,.86,wet)*nearRide-.045;
        world=vec3(point.x,h*${height}*storm.z*wet*nearRide+rise,point.y);
        sheet=vec2(uv.x*profile.z,u);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: `
      uniform float t,warm,night,flame;
      uniform vec3 haze,target,storm,profile;
      varying vec3 world;
      varying vec2 sheet;
      varying float rise;
      ${waterNoise}
      void main(){
        vec3 n=normalize(cross(dFdx(world),dFdy(world)));
        vec3 view=cameraPosition-world;
        float dist=length(view);
        // Open a soft window only where a wall crosses the chase sightline.
        vec3 aim=target-cameraPosition;
        float q=clamp(dot(-view,aim)/max(.01,dot(aim,aim)),0.,1.);
        float clear=smoothstep(.37,1.04,length(view+q*aim));
        // Taper the barrel shoulders and foot edges so the curling sheet
        // dissolves naturally into spray instead of slicing off flat.
        float endFade=smoothstep(0.,2.2,sheet.x)*(1.-smoothstep(profile.z-2.2,profile.z,sheet.x));
        float edgeFade=smoothstep(0.,.06,sheet.y)*(1.-smoothstep(.92,1.,sheet.y));
        float opacity=clear*endFade*edgeFade*smoothstep(.56,1.32,dist)*smoothstep(.015,.36,rise);
        if(opacity<.01)discard;
        float rim=1.-abs(dot(n,view/dist));
        vec2 uv=sheet*vec2(2.25,13.)-vec2(.45,2.9)*t;
        float flow=noise(uv);
        float fleck=noise(uv*vec2(4.6,2.8)+vec2(flow*1.7,t));
        float streak=noise(sheet*vec2(6.,81.)+vec2(flow,t*-7.3));
        float inside=smoothstep(.54,.69,sheet.y);
        vec3 base=mix(vec3(.006,.19,.32),vec3(.002,.076,.19),inside);
        base=mix(base,vec3(.018,.57,.56),smoothstep(.13,1.62,rise)*(.58+.39*flow));
        base+=vec3(.045,.15,.16)*(streak-.45)+vec3(.14,.28,.33)*rim*rim;
        // Darker water at the concave base, backlit translucent film at the lip.
        float crest=smoothstep(.35,1.65,rise);
        vec3 sun=normalize(vec3(-.4,.128-.076*warm,.84));
        float sunward=max(0.,-dot(view/dist,sun));
        base*=1.-.24*inside*(1.-crest);
        base+=vec3(.05,.29,.22)*crest*flow*(.42+sunward*sunward);
        // A clear window under the lip, with a bright internal reflection
        // along the rolling edge and an opaque aerated leading curtain.
        float film=smoothstep(.11,.44,sheet.y)*(1.-smoothstep(.43,.56,sheet.y));
        float veins=1.-smoothstep(.015,.085,abs(.52*flow+.48*streak-.48));
        float clearFilm=film*crest*(1.-rim*rim)*(1.-storm.x*.74);
        opacity*=1.-clearFilm*(.24+.13*fleck);
        base+=vec3(.045,.19,.15)*clearFilm*(.46+veins)*(.65+sunward);
        float glitter=pow(max(dot(reflect(-view/dist,n),sun),0.),44.);
        base+=vec3(1.,.88,.66)*glitter*fleck;
        float lip=abs(sheet.y-.57+.073*(flow-.5)+.069*(fleck-.5));
        if(lip<.27){
          vec2 sprayUV=sheet*vec2(29.,156.)+vec2(flow*3.-t*2.,fleck*2.-t*14.);
          float flake=noise(sprayUV);
          float fizz=noise(mat2(1.8,.9,-.9,1.8)*sprayUV+streak);
          float bubbles=.41*flake+.31*streak+.28*fizz;
          float feather=lip+.21*(.5-bubbles);
          float foam=1.-smoothstep(.044,.086,feather);
          float lace=(1.-smoothstep(.076,.235,lip))*smoothstep(.47,.59,bubbles);
          vec3 white=mix(vec3(.41,.84,.91),vec3(1.),smoothstep(.23,.56,bubbles));
          base=mix(base,white,max(foam,lace));
        }
        base*=mix(vec3(1.),vec3(1.12,.77,.61),warm*.65);
        base*=mix(vec3(1.),vec3(.12,.17,.36),night*.89);
        base*=mix(vec3(1.),vec3(.48,.61,.72),storm.x);
        base+=storm.y*vec3(.08,.14,.17);
        if(flame>0.){
          float tongues=noise(vec2(sheet.x*4.5+flow*2.,rise*1.7-t*4.));
          float heat=smoothstep(.33,.84,tongues*.6+flow*.24+fleck*.16+.12-1.12*lip);
          float fire=smoothstep(.07,.78,heat)*smoothstep(.2,.91,rise);
          base=mix(base,vec3(1.,.021+.47*heat*heat,.008)*(.64+.55*heat),fire);
          base+=vec3(.41,.042,.004)*exp(-lip*7.)*flow;
          float flameVeil=1.-smoothstep(.008,.067,abs(lip-.19*tongues*flow));
          base+=vec3(1.,.4,.055)*flameVeil*fire;
          base+=vec3(.56,.11,.016)*smoothstep(.22,.76,heat)*streak;
        }
        base=mix(base,haze,smoothstep(8.,34.,dist));
        gl_FragColor=vec4(base,opacity*.96);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.Mesh(geometry, mat);
  mesh.name = "Peeling island swell";
  mesh.frustumCulled = false;
  mesh.visible = false;
  // The first six rows share the ridge stations with the sheet. Each
  // seed runs its own short ballistic cycle off the pitching tip.
  const seeds = new Float32Array((columns + 1) * 6 * 3);
  for (let i = 0; i < seeds.length; i++)
    seeds[i] = (i * 0.618034 + Math.sin(i * 5.4) * 0.36 + 1) % 1;
  const spray = new T.BufferGeometry();
  spray.setAttribute("position", new T.BufferAttribute(seeds, 3));
  spray.setAttribute("section", sections);
  const pixelHeight = { value: 720 };
  const mist = new T.Points(
    spray,
    new T.ShaderMaterial({
      uniforms: { ...mat.uniforms, pixelHeight },
      transparent: true,
      depthWrite: false,
      vertexShader: `
      uniform float t,pixelHeight;
      uniform vec3 profile,storm;
      uniform vec2 across,origin;
      uniform vec4 rider;
      uniform sampler2D depthMask;
      attribute vec3 section;
      varying float alpha;
      void main(){
        float age=fract(position.x+t*(1.49+.7*position.y));
        float energy=section.z;
        float reach=1.07*profile.y-1.75*(1.-energy)+age*(position.z-.27)*.52-.72*storm.x*age*age;
        vec2 point=section.xy+across*reach+vec2(across.y,-across.x)*(.5-position.y)*.27;
        vec2 p0=point/${scale};
        float h=0.,phase=0.;vec2 slope=vec2(0.);
        ${waveCode}
        float wet=texture2D(depthMask,(point-origin)/${windowSize.toFixed(1)}+.5).r;
        float rise=profile.x*(.72*energy+.45*position.y*age-.94*age*age);
        vec3 world=vec3(point.x,h*${height}*storm.z*wet+rise,point.y);
        vec4 eye=viewMatrix*vec4(world,1.);
        alpha=smoothstep(.78,.93,energy)*smoothstep(.68,.94,wet)
              *(1.-smoothstep(6.,9.,distance(point,rider.xy)))
              *smoothstep(.7,1.45,-eye.z)*(1.-age*age)*.84;
        gl_PointSize=clamp((.006+.012*position.z)*pixelHeight/max(.2,-eye.z),1.,13.);
        gl_Position=alpha>.01?projectionMatrix*eye:vec4(2.,2.,2.,1.);
      }`,
      fragmentShader: `
      varying float alpha;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.83,.97,1.,alpha*(1.-smoothstep(.12,.5,d)));
        #include <colorspace_fragment>
      }`,
    }),
  );
  const screen = new T.Vector2();
  mist.onBeforeRender = (renderer) => {
    pixelHeight.value = renderer.getDrawingBufferSize(screen).y;
  };
  mist.frustumCulled = false;
  mist.name = "Breaking lip spray";
  mesh.add(mist);
  // Keep long stretches of free surf between hollow waves. The timers
  // only make a set eligible; it still has to meet an incoming crest.
  let next = 0,
    showcase = 0,
    born = -Infinity,
    speed = 0,
    lastCrest = Infinity,
    inside = 0,
    previous = 0,
    boostUntil = -Infinity,
    rewarded = false;
  function reset() {
    lastCrest = Infinity;
    inside = previous = state.exitBoost = 0;
    boostUntil = -Infinity;
    rewarded = state.big = state.deep = false;
    next = 18 + random() * 12;
    showcase = 180 + random() * 120;
    born = -Infinity;
    mesh.visible = false;
    state.cover = 0;
    state.approaching = false;
    state.side = 1;
  }

  reset();

  function update(ride: Ride, land: boolean, run?: TubeSection) {
    const t = ride.elapsed,
      x = ride.x * scale,
      z = ride.z * scale;
    const fx = Math.sin(ride.heading),
      fz = Math.cos(ride.heading);
    state.cover = 0;
    state.approaching = false;
    mesh.visible = false;
    const dt = T.MathUtils.clamp(t - previous, 0, 0.08);
    previous = t;
    if (land || ride.recovery || ride.air || ride.speed <= 3) inside = 0;
    if (land || ride.recovery) boostUntil = -Infinity;
    state.exitBoost = 1 - smooth(t, boostUntil - 1.6, boostUntil);
    state.big = false;
    if (!state.exitBoost) state.deep = false;
    mat.uniforms.flame.value = Number(!!run?.fire);
    if (run && !land) {
      born = -Infinity;
      next = t + 12;
      normal.set(run.side, 0);
      profile.set(1.17, 1.32, run.length);
      mat.uniforms.night = ocean.uniforms.night;
      mat.uniforms.warm = ocean.uniforms.warm;
      target.set(
        x,
        surface(ride.x, ride.z, t).height * height * storm.value.z +
          ride.air * scale +
          0.29,
        z,
      );
      for (let i = -1; i <= columns; i++) {
        const s = i < 0 ? z - run.start : (run.length * i) / columns;
        const bend = 0.18 * Math.sin(0.62 * s - 1.53 * t);
        const edge = Math.min(s, run.length - s);
        const energy =
          smooth(edge, 0, 1.95) *
          (run.fire ? 1 - 0.94 * smooth(z - run.start - s, 1.65, 4.3) : 1) *
          (1 - 0.85 * run.collapse) *
          (0.99 + 0.035 * Math.sin(1.5 * s - 2.4 * t));
        if (i < 0) {
          state.side = -run.side;
          state.approaching = s < 0;
          if (!ride.air && !ride.recovery)
            state.cover =
              smooth(energy, 0.55, 0.91) *
              (1 - smooth(Math.abs(x - run.x - bend), 0.49, 1.14));
        } else
          for (let j = 0; j <= rows; j++)
            sections.setXYZ(
              j * (columns + 1) + i,
              run.x + bend,
              run.start + s,
              energy,
            );
      }
      sections.needsUpdate = true;
      mesh.visible = true;
      return;
    }
    if (land) {
      born = -Infinity;
      next = Math.max(next, t + 1.35);
      return;
    }
    // Let players drift and look around. Once a set has formed it
    // continues travelling even if they stop pumping or turn away.
    if (
      t >= next &&
      ride.speed >= 6 &&
      !ride.air &&
      !ride.recovery &&
      depth(x, z) > 0.65
    ) {
      const [, kx, kz, omega] = swells[0];
      // Predict the crest crossing two seconds ahead. Grow the lip on
      // that line, never on an arbitrary side of the surfer.
      const lead = 2;
      const px = ride.x + lead * fx * ride.speed;
      const pz = ride.z + lead * fz * ride.speed;
      const phase = primaryPhase(px, pz, t + lead);
      const crest = Math.round((phase - Math.PI / 2) / (2 * Math.PI));
      const error = phase - (Math.PI / 2 + crest * 2 * Math.PI);
      if (crest === lastCrest || Math.abs(error) > 0.34) return;
      if (depth(px * scale, pz * scale) < 0.82) return;
      const k = Math.hypot(kx, kz);
      normal.set(kx / k, kz / k);
      const side = normal.x * fz - normal.y * fx >= 0 ? 1 : -1;
      tangent.set(side * -normal.y, side * normal.x);
      speed = (omega * scale) / k;
      start
        .set(px * scale, pz * scale)
        .addScaledVector(normal, -speed * lead - (error * scale) / k);
      born = t;
      lastCrest = crest;
      const giant = t >= showcase;
      const peak = giant
        ? 1.92 + 0.24 * storm.value.x
        : (crest % 4 === 0 ? 1.24 : 0.78) + 0.4 * (storm.value.z - 1);
      profile.set(peak, 1 + 0.39 * (peak - 1), 15 + 8 * (peak - 1));
      if (giant) showcase = t + 180 + random() * 120;
      const gap = 45 + random() * 45;
      // If the next ordinary set would crowd the showcase, defer it.
      next = Math.max(t + 45, Math.min(t + gap, showcase));
      rewarded = false;
      inside = 0;
    }
    const age = t - born;
    const length = profile.z;
    const duration = 6.1 + Math.max(0, profile.x - 1) * 1.6;
    if (age >= duration) {
      inside = 0;
      return;
    }
    state.big = profile.x > 1.2 && !rewarded;
    center.copy(start).addScaledVector(normal, speed * age);
    const along = (x - center.x) * tangent.x + (z - center.y) * tangent.y;
    const cross = (x - center.x) * normal.x + (z - center.y) * normal.y;
    if (Math.abs(cross) > 12 || Math.abs(along) > length * 0.5 + 12) return;
    state.approaching =
      age < 3.4 && Math.abs(cross) < 12 && Math.abs(along) < length * 0.5;
    mat.uniforms.night = ocean.uniforms.night;
    mat.uniforms.warm = ocean.uniforms.warm;
    const strength =
      smooth(age, 0, 0.72) * (1 - smooth(age, duration - 1.86, duration));
    const sea = surface(ride.x, ride.z, t);
    target.set(
      x,
      sea.height * height * storm.value.z * depth(x, z) +
        ride.air * scale +
        0.29,
      z,
    );
    let maxEnergy = 0;
    const station = (a: number, column: number) => {
      // Advect the ridge with the set. Where the long swell passes,
      // the tip bends forward and the section throws slightly higher.
      const px = center.x + a * tangent.x,
        pz = center.y + a * tangent.y;
      const h = surface(px / scale, pz / scale, t).height;
      // A travelling shoulder breaks up the straight lip. Use the same
      // displacement for the visible curl and the rider's cover test.
      const shoulder = Math.sin(a * 0.67 - age * 1.4);
      const bend = 0.13 * h + 0.12 * shoulder * profile.y;
      const cx = px + normal.x * bend,
        cz = pz + normal.y * bend;
      const clear = Math.min(
        depth(cx, cz),
        depth(cx - normal.x * profile.y, cz - normal.y * profile.y),
        depth(cx + profile.y * normal.x, cz + profile.y * normal.y),
      );
      const edge = length * 0.5 - Math.abs(a);
      // Vary peel speed by wave size and storm intensity so calm sunset
      // tubes hold open while big storm sets peel fast and aggressively.
      const peelRate =
        (0.115 + 0.065 * Math.min(1, Math.max(0, profile.x - 0.8))) *
        (1 + 0.25 * storm.value.x);
      const peel = age - peelRate * a;
      const energy =
        strength *
        smooth(peel, 0, 1.52) *
        (1 - smooth(peel, 3.6, 5.6)) *
        smooth(edge, 0, 2.7) *
        smooth(clear, 0.32, 0.86) *
        (0.96 + 0.045 * h + 0.035 * shoulder);
      if (column < 0) {
        // The cover region lies entirely inside the arch, away from
        // the foot and the lip. Cue only while riding on the water.
        const offset = (cross - bend + 1.75 * (1 - energy)) / profile.y;
        if (!ride.air && !ride.recovery)
          state.cover =
            smooth(energy, 0.64, 0.9) *
            (1 - smooth(Math.abs(offset), 0.48, 0.93));
        state.side = normal.x * fz - normal.y * fx >= 0 ? -1 : 1;
        return;
      }
      maxEnergy = Math.max(maxEnergy, energy);
      for (let j = 0; j <= rows; j++)
        sections.setXYZ(j * (columns + 1) + column, cx, cz, energy);
    };
    station(along, -1);
    // Require a clean, sustained line. Crossing back and forth at the lip
    // cannot farm multiple launches from one wave.
    if (state.cover > 0.35 && ride.speed > 3) {
      inside += dt;
      if (!rewarded && inside >= 1.5) state.deep = true;
    } else {
      if (!rewarded && inside >= 0.55 && depth(x, z) > 0.65) {
        rewarded = true;
        state.deep = inside >= 1.5;
        // A deep run earns a held boost before the normal 1.6s fade.
        boostUntil = t + (state.deep ? 3.2 : 1.6);
        state.exitBoost = 1;
      }
      inside = 0;
    }
    for (let i = 0; i <= columns; i++) station(length * (i / columns - 0.5), i);
    // Boost lip spray mist intensity briefly on a clean barrel exit spit.
    mist.material.uniforms.t = ocean.uniforms.t;
    mist.scale.setScalar(state.exitBoost > 0.2 ? 1.12 : 1);
    mesh.visible = maxEnergy > 0.04;
    sections.needsUpdate = true;
  }
  return { mesh, state, update, reset };
}

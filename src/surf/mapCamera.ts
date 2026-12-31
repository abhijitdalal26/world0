import { falls, sink, wind, glacier, pier, auroraSky } from "./wildCoasts";
import { maelstrom, opening, passage } from "./tides";
import { diveReef } from "./diveReef";
import * as T from "three";
import type { BossState } from "./kraken";
import { den } from "./krakenPath";
import { sunsetHeading } from "./quietRide";
import { northernSnow } from "./northernSnow";
import { polarWeight } from "./polar";
import { coastalRain, stormShader } from "./stormSky";
import type { WeatherFrame } from "./weather";
import type { mapRider } from "./mapRider";

type Frame = ReturnType<ReturnType<typeof mapRider>["update"]>;
type Extras =
  | "footBob"
  | "stunt"
  | "stuntMix"
  | "skyhookIntro"
  | "stuntAge"
  | "stuntFlight"
  | "stuntLoad"
  | "stuntHit"
  | "stuntFailed"
  | "stuntStrike"
  | "stuntAlong"
  | "stuntVariant"
  | "kiteSide"
  | "kite"
  | "accent"
  | "sit"
  | "paddle"
  | "cruise"
  | "dive"
  | "finale"
  | "vertical"
  | "recovery"
  | "waterline"
  | "wallSide";
type Player = Omit<Frame, Extras | "weather" | "boss"> &
  Partial<Pick<Frame, Extras>> & { weather?: WeatherFrame; boss?: BossState };

// The atlas keeps its own orthographic camera, including its screen-space
// overlays. Only the rider looks through this lens.
export function mapCamera(
  compact = globalThis.matchMedia?.("(pointer: coarse)").matches ?? false,
) {
  const camera = new T.PerspectiveCamera(54, 1, 0.035, 85);
  const fog = new T.Fog(0xb9e4f1, 9, 34);
  const blue = new T.Color(0x1363b0),
    dusk = new T.Color(0xffb681),
    night = new T.Color(0x102045),
    twilight = new T.Color(0x604788),
    zenith = new T.Color(0x070e27),
    high = new T.Color(),
    day = fog.color.clone(),
    iceDay = new T.Color(0xd3e7f0),
    iceSky = new T.Color(0x497ea2),
    iceNight = new T.Color(0x203954),
    iceZenith = new T.Color(0x092337),
    coldColor = new T.Color(),
    mist = new T.Color(0x6b879c),
    darkMist = new T.Color(0x12213b),
    stormHaze = new T.Color();
  // One mipmapped noise tile feeds both cloud layers. Keep the sky in
  // world space so carving and jumping never move the horizon.
  const cells = new Uint8Array(128 * 128);
  let seed = 931;
  for (let i = 0; i < cells.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    cells[i] = seed >>> 24;
  }
  const field = new T.DataTexture(cells, 128, 128, T.RedFormat);
  field.wrapS = field.wrapT = T.RepeatWrapping;
  field.magFilter = T.LinearFilter;
  field.minFilter = T.LinearMipmapLinearFilter;
  field.generateMipmaps = true;
  field.needsUpdate = true;
  const sky = new T.Mesh(
    new T.SphereGeometry(70, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        field: { value: field },
        storm: { value: 0 },
        front: { value: 0 },
        north: { value: 0 },
        darkness: { value: 0 },
        flash: { value: 0 },
        strike: { value: 0 },
        bearing: { value: new T.Vector2(0, 1) },
        drift: { value: 0 },
        horizon: { value: fog.color },
        high: { value: high },
        sunset: { value: 0 },
        moon: { value: 0 },
      },
      vertexShader: `varying vec3 ray;
      void main(){ ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 ray;uniform vec3 horizon,high;
      uniform float sunset,moon,drift,north;
      uniform sampler2D field;
      float cell(vec2 q){
        // Smooth interpolation at low frequencies, then let mipmaps filter the horizon.
        vec2 f=fract(q);
        return texture2D(field,(floor(q)+f*f*(3.-2.*f)+.5)/128.).r;
      }
      ${stormShader}
      void main(){
        vec3 dir=normalize(ray);
        // Keep the glow fixed in world space on the water's glint bearing.
        vec3 axis=normalize(vec3(-.4, .128-.076*sunset, .84));
        float r=length(dir-axis);
        float haze=smoothstep(0.,.045,dir.y);
        vec3 tint=mix(vec3(1.,.84,.55),vec3(1.,.43,.15),sunset);
        tint=mix(tint,vec3(.41,.68,1.),moon);
        vec3 sky=mix(horizon,high,smoothstep(-.016,.226,dir.y));
        // Warm atmospheric horizon scatter adds depth across distant islands.
        float band=exp(-abs(dir.y)*9.5);
        sky+=mix(vec3(.09,.06,.02),vec3(.24,.11,.03),sunset)*band*(1.-.85*moon)*(1.-.6*storm);
        sky+=tint*haze*(1.-.74*moon)*(.34*exp(-3.4*r)+.78*exp(-22.*r));
        float disc=1.-smoothstep(.021,.0235,r);
        sky=mix(sky,mix(vec3(1.,1.,.91),vec3(.78,.9,1.),moon),disc*haze);
        if(moon>.01){
          // Angular coordinates anchor stars to the horizon through turns.
          vec2 p=vec2(atan(dir.z,dir.x)*.15915494*224.,dir.y*36.);
          vec3 seed=fract(floor(p).xyx*vec3(.1031,.103,.0973));
          seed+=dot(seed,seed.yzx+33.33);
          vec3 h=fract((seed.xxy+seed.yzz)*seed.zyx);
          float star=length(fract(p)-.22-.56*h.xy);
          float size=clamp(fwidth(dir.y)*36.,.027,.15);
          sky+=vec3(.67,.81,1.)*smoothstep(.78,1.,h.z)*moon*haze*
               (1.-smoothstep(.006,.028+size,star));
        }
        // Perspective projection onto a low cumulus deck and a thinner,
        // faster high layer. Offset the density towards the sun for silver edges.
        vec2 uv=dir.xz/(.095+max(dir.y,0.));
        vec2 q=uv*2.6+vec2(drift,drift*.21);
        mat2 wind=mat2(.8,.6,-.6,.8);
        float broad=cell(q);
        float billow=cell(wind*q*2.13+vec2(12.,drift*.23));
        float fine=cell(q*5.27+billow*.75);
        float lace=cell(wind*q*12.1+fine);
        float vapor=.5*broad+.27*billow+.16*fine+.07*lace;
        float mass=smoothstep(.53,.66,vapor);
        float rim=clamp(.4+2.4*(broad-cell(q+axis.xz*.38))+.5*(fine-.5),0.,1.);
        float veil=smoothstep(.58,.85,cell(uv*vec2(2.,6.)+drift*1.3)*.72+.28*lace);
        float fade=smoothstep(.006,.105,dir.y);
        vec3 lit=mix(vec3(1.,.987,.93),vec3(1.,.55,.24),sunset);
        vec3 shade=mix(vec3(.33,.52,.72),vec3(.26,.16,.28),sunset);
        vec3 vaporLight=mix(shade,lit,rim+.16*(1.-mass));
        vaporLight=mix(vaporLight,vec3(.018,.035,.079)*(.42+rim),moon);
        sky=mix(sky,vaporLight,fade*(.9*mass+.19*veil*(1.-mass))*
              (.55+.45*smoothstep(.02,.15,r)));
        if(storm+front>.001)sky=overcast(sky,dir,uv,vapor,drift);
        ${auroraSky}
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  // Let opaque buildings, foliage and waves reject hidden sky fragments.
  sky.renderOrder = 2;
  sky.visible = false;
  const rain = coastalRain(compact);
  const flakes = northernSnow(compact);
  let polar = 0;
  sky.add(rain, flakes.snow);

  // Ambient orbital satellite arcing smoothly across the night/twilight sky.
  const satGroup = new T.Group();
  const satBody = new T.Mesh(
    new T.SphereGeometry(0.19, 8, 8),
    new T.MeshBasicMaterial({ color: 0xe6f8ff, fog: false }),
  );
  const satTail = new T.Mesh(
    new T.CylinderGeometry(0.01, 0.08, 3.2, 6, 1, true),
    new T.MeshBasicMaterial({
      color: 0x9ce2ff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: T.AdditiveBlending,
      fog: false,
    }),
  );
  satTail.rotation.z = Math.PI / 2;
  satTail.position.x = -1.6;
  satGroup.add(satBody, satTail);
  sky.add(satGroup);

  // Distant SpaceX-style orbital launch rising into the horizon sky periodically.
  const launchPlume = new T.Mesh(
    new T.CylinderGeometry(0.06, 0.34, 4.8, 8, 1, true),
    new T.MeshBasicMaterial({
      color: 0xffb35c,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      blending: T.AdditiveBlending,
      fog: false,
    }),
  );
  const launchTip = new T.Mesh(
    new T.SphereGeometry(0.32, 8, 8),
    new T.MeshBasicMaterial({
      color: 0xfff3c4,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: T.AdditiveBlending,
      fog: false,
    }),
  );
  launchTip.position.y = 2.4;
  launchPlume.add(launchTip);
  launchPlume.visible = false;
  sky.add(launchPlume);
  let skyClock = 0;
  const deep = new T.Mesh(
    new T.SphereGeometry(6.8, 24, 12),
    new T.ShaderMaterial({
      side: T.BackSide,
      uniforms: { time: { value: 0 } },
      vertexShader: `varying vec3 ray;
        void main(){ ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 ray; uniform float time;
        void main(){
          vec3 d=normalize(ray);
          float glow=smoothstep(-.62,.85,d.y);
          vec2 p=d.xz/(.25+abs(d.y));
          vec2 wave=sin(9.*p+time+sin(p.yx*4.-time));
          float caustic=pow(max(0.,1.-abs(wave.x+wave.y)),5.);
          float shafts=pow(.5+.5*sin(33.*d.x+12.*d.z+sin(66.*d.x+time)),4.);
          vec3 color=mix(vec3(.002,.012,.058),vec3(.015,.48,.59),glow*glow);
          color+=vec3(.14,.55,.52)*(caustic*smoothstep(.12,.6,d.y)+.24*shafts*glow);
          gl_FragColor=vec4(color,1.);
          #include <colorspace_fragment>
        }`,
    }),
  );
  // Single instanced shoal. Tail flex trails the narrow end of each body.
  const fishShape = new T.BufferGeometry();
  fishShape.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      [
        1, 0, 0, 0.14, 0.34, 0, -0.78, 0, 0, 0.12, -0.3, 0, -0.62, 0, 0, -1.18,
        0.36, 0, -1.06, 0, 0, -1.18, -0.36, 0, 0.33, 0.22, 0, -0.23, 0.51, 0,
        -0.24, 0.17, 0, 0.1, 0, 0.21, 0.1, 0, -0.21,
      ],
      3,
    ),
  );
  fishShape.setIndex([
    0, 1, 11, 1, 2, 11, 2, 3, 11, 3, 0, 11, 0, 1, 12, 1, 2, 12, 2, 3, 12, 3, 0,
    12, 4, 5, 6, 4, 6, 7, 8, 9, 10,
  ]);
  const shoal = new T.InstancedMesh(
    fishShape,
    new T.MeshBasicMaterial({
      color: 0x073553,
      side: T.DoubleSide,
    }),
    compact ? 14 : 25,
  );
  shoal.frustumCulled = false;
  const fish = new T.Object3D();
  const bubbles = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    new T.MeshBasicMaterial({
      color: 0x9defff,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    }),
    compact ? 42 : 90,
  );
  bubbles.frustumCulled = false;
  let reef: ReturnType<typeof diveReef> | undefined;
  deep.add(shoal, bubbles);
  deep.visible = false;
  sky.add(deep);
  let shotHeight = 0,
    shotTime = -1,
    shotKind: Player["stunt"],
    shotYaw = 0,
    lens = 0;
  let seated = false,
    cruiseTime = 0,
    quietYaw = 0,
    lastQuiet = 0;
  let orbit = 0,
    elevation = 0,
    zoom = 1,
    clearance = 1;
  // Mouse orbit is independent of steering and of the persistent street camera.
  let glance = 0,
    pitch = 0,
    wantedGlance = 0,
    wantedPitch = 0;
  function glanceBy(dx: number, dy: number) {
    wantedGlance = T.MathUtils.clamp(
      wantedGlance - dx * 0.006,
      -Math.PI,
      Math.PI,
    );
    wantedPitch = T.MathUtils.clamp(wantedPitch + dy * 0.003, -0.42, 1.25);
  }
  function releaseGlance() {
    wantedGlance = wantedPitch = 0;
  }
  function lookAround(dx: number, dy: number) {
    orbit -= dx * 0.007;
    elevation = T.MathUtils.clamp(elevation + dy * 0.005, -0.32, 0.72);
  }
  function zoomStreet(delta: number) {
    zoom = T.MathUtils.clamp(zoom * Math.exp(delta * 0.001), 0.65, 2);
  }
  let yaw = 0,
    base = 0,
    onFoot = 0,
    speed = 0,
    lift = 0,
    offset = 0,
    flight = 0,
    arc = 0,
    turn = 0,
    drop = 0,
    swellAhead = 0,
    wall = 0,
    wash = 0,
    tube = 0,
    boost = 0,
    arena = 0,
    entry = 0,
    impact = 0;
  const target = new T.Vector3(),
    shoulder = new T.Vector3(),
    eye = new T.Vector3(),
    ray = new T.Raycaster(),
    dir = new T.Vector3();
  const hits: T.Intersection[] = [];
  function obstruction(
    from: T.Vector3,
    obstacles: T.Object3D[],
    margin: number,
  ) {
    ray.far = dir.subVectors(eye, from).length();
    ray.set(from, dir.normalize());
    hits.length = 0;
    ray.intersectObjects(obstacles, true, hits);
    return hits.length
      ? Math.max(0.01, (hits[0].distance - margin) / ray.far)
      : 1;
  }
  function follow(
    p: Player,
    aspect: number,
    dt: number,
    reset: boolean,
    reduced: boolean,
    obstacles: T.Object3D[],
    lowPower = false,
  ) {
    const ease = (rate: number) => (reset ? 1 : -Math.expm1(-rate * dt));
    const sit = p.sit ?? 0,
      paddle = p.paddle ?? 0,
      cruise = p.cruise ?? 0;
    const quiet = Math.min(1, sit + paddle + cruise);
    seated = sit > 0.05;
    if (!cruise || reset) cruiseTime = 0;
    else if (!reduced) cruiseTime += dt;
    if (reset || (p.wet && !seated)) {
      orbit = elevation = 0;
      zoom = 1;
    }
    if (
      reset ||
      !p.wet ||
      quiet ||
      p.dive ||
      p.stuntMix ||
      (p.finale != null && p.finale >= 0)
    )
      releaseGlance();
    const response = reduced ? 1 : ease(wantedGlance || wantedPitch ? 18 : 6);
    glance += (wantedGlance - glance) * response;
    pitch += (wantedPitch - pitch) * response;
    const size = p.size;
    camera.near = Math.min(0.035, size * 0.14);
    arena += (Number(!!p.encounter) - arena) * ease(4);
    // Ease out to a water-level establishing shot as the mantle surfaces.
    // The angle stays tied to steering. Turning away or taking the ramp
    // releases the shot before it can obscure the deck.
    entry = p.boss ? (reset ? 0 : entry) + dt : 0;
    const toward = Math.atan2(den.x - p.x, den.z - p.z);
    const reveal =
      !reduced && p.boss && p.boss.seconds < 4
        ? T.MathUtils.smoothstep(entry, 0, 0.85) *
          (1 - T.MathUtils.smoothstep(entry, 1.34, 3.3)) *
          T.MathUtils.smoothstep(Math.cos(toward - p.heading), 0.58, 0.96) *
          T.MathUtils.smoothstep(Math.hypot(p.x - den.x, p.z - den.z), 10, 15)
        : 0;
    // Teleporting to the den after several complete turns must never spin
    // the camera through those turns again. Always take the short arc.
    const delta = p.heading - yaw;
    yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * ease(p.wet ? 6 : 8);
    const free = !reduced && p.wet && !p.encounter;
    const carve =
      free && !p.air ? p.lean * T.MathUtils.smoothstep(p.speed, 3, 9) : 0;
    turn += (carve - turn) * ease(6.5);
    // Look through the face before the nose pitches. Do not let camera
    // anticipation take over a scripted shot, free look or walking.
    const tracking =
      free &&
      !p.stunt &&
      !quiet &&
      !p.dive &&
      !p.kite &&
      Math.abs(glance) < 0.1;
    let grade = 0;
    if (tracking && !p.air && p.waterline && p.speed > 3) {
      const range = 0.78 + 0.46 * speed;
      grade =
        (p.waterline(
          p.x + range * Math.sin(p.heading),
          p.z + range * Math.cos(p.heading),
        ) -
          p.waterline(p.x, p.z)) /
        range;
    }
    swellAhead +=
      (T.MathUtils.smoothstep(grade, 0.075, 0.58) - swellAhead) * ease(4.7);
    drop +=
      (T.MathUtils.smoothstep(-grade, 0.08, 0.52) * speed - drop) * ease(4);
    wall += ((free ? (p.wallSide ?? 0) * p.cover : 0) - wall) * ease(5);
    wash +=
      ((free ? T.MathUtils.smoothstep(p.recovery ?? 0, 0, 0.48) : 0) - wash) *
      ease(9);
    const climb =
      free && p.air ? T.MathUtils.clamp((p.vertical ?? 0) * 0.36, -1, 1) : 0;
    arc += (climb - arc) * ease(8);
    onFoot += (Number(!p.wet) - onFoot) * ease(4);
    speed +=
      ((p.wet && !reduced ? T.MathUtils.smoothstep(p.speed, 4, 14) : 0) -
        speed) *
      ease(2);
    // Follow less of the jump than of the swell, so the waterline gives
    // a real height cue. Keep the horizon level even on a hard landing.
    flight +=
      ((reduced ? 0 : T.MathUtils.smoothstep(p.air, 0, 0.6)) - flight) *
      ease(6);
    tube += ((reduced ? 0 : p.cover) - tube) * ease(5);
    boost += (Number(p.boosting && !reduced) - boost) * ease(3);
    impact += ((reduced ? 0 : p.compression) - impact) * ease(14);
    base +=
      (p.height - (0.21 - 0.17 * arena) * p.air - base) *
      ease(p.wet ? 5 + arena * 9 : 10);
    // Limit vertical lag over a steep lip and on the way down from a
    // spring jump. Preserve the separate crown and walking choreography.
    if (p.wet && !p.encounter)
      base = T.MathUtils.clamp(base, p.height - 0.52, p.height + 0.22);
    camera.aspect = aspect;
    camera.fov =
      52 +
      arena * 14 +
      reveal * 6 +
      speed * 5 +
      2.65 * drop +
      boost * 5 +
      flight * (1 - arena) * 3 +
      5.5 * tube +
      Math.max(0, 1 - aspect) * 19;
    camera.fov = T.MathUtils.lerp(
      camera.fov,
      46 + 20 * Math.max(0, 1 - aspect),
      quiet,
    );
    const intro = p.stunt === "heli" && !reduced ? (p.skyhookIntro ?? 0) : 0;
    const shot = p.stunt && !reduced ? (p.stuntMix ?? 0) : 0;
    const framing = shot + (1 - shot) * intro;
    const hit = p.stuntHit ?? -1,
      load = p.stuntLoad ?? 0;
    const shock =
      hit >= 0
        ? Math.sin(Math.min(1, hit / 0.39) * Math.PI) *
          Math.exp(-4 * hit) *
          (p.stuntStrike ?? 0)
        : 0;
    const dropping = T.MathUtils.smoothstep(-(p.vertical ?? 0), 0.4, 4.8);
    const cut = reset || shotKind !== p.stunt || shotTime > (p.stuntAge ?? 0);
    shotKind = p.stunt;
    shotTime = p.stuntAge ?? 0;
    const wanted = shot * (dropping * 4.4 - 2.4 * load + shock * 2.2);
    lens = cut || !shot ? 0 : T.MathUtils.lerp(lens, wanted, ease(8));
    camera.fov += lens;
    camera.updateProjectionMatrix();
    // A small quartering offset separates the two feet and exposes the deck.
    // Ease across the tail on heel-side turns so the board still points
    // into the bend, including during a quick reversal.
    const bias = (0.26 - 0.19 * turn) * (1 - onFoot) * Math.min(1, aspect);
    offset += (bias - offset) * ease(5);
    const chaseAngle =
      yaw +
      orbit * onFoot +
      0.24 * reveal * Math.min(1, aspect) -
      (1 - 0.91 * arena) *
        (offset * (1 - tube) +
          (0.39 * flight + 0.24 * (p.accent ?? 0) * (free ? 1 : 0)) *
            Math.min(1, aspect) +
          0.22 * wall * Math.min(1, aspect));
    // Swing the lens around the rider, never through the board, even
    // when entering a cruise facing directly away from the sunset.
    const portrait = Math.min(1, aspect);
    const sweep = reduced ? 0 : Math.sin(cruiseTime * 0.16);
    const sunsetAngle = sunsetHeading + portrait * (0.29 + 0.16 * sweep);
    const relaxedAngle =
      cruise > Math.max(sit, paddle)
        ? sunsetAngle
        : yaw + (sit > paddle ? orbit - 0.94 : -0.68);
    // Dampen a single continuous yaw rather than interpolating positions
    // across the board. Release immediately as the activity fades out.
    const leaving = quiet < 0.999 && quiet < lastQuiet;
    lastQuiet = quiet;
    const desired = leaving ? chaseAngle : relaxedAngle;
    const change = desired - quietYaw;
    if (quiet < 0.001) quietYaw = chaseAngle;
    else
      quietYaw +=
        Math.atan2(Math.sin(change), Math.cos(change)) *
        ease(leaving ? 6 : seated ? 9 : 3);
    const angle = quietYaw + glance;
    const back = T.MathUtils.lerp(
      2.04 +
        arena * 1.51 +
        1.68 * reveal +
        0.28 * speed +
        (0.58 - 0.38 * arena) * flight -
        0.31 * tube * Math.min(1, aspect) +
        0.22 * boost +
        0.24 * wash,
      size * 7 * zoom * Math.cos(elevation),
      onFoot,
    );
    const dx = Math.sin(angle),
      dz = Math.cos(angle);
    const y =
      base +
      T.MathUtils.lerp(
        1.17 +
          arena * (0.69 + 1.2 * T.MathUtils.smoothstep(p.height, 2, 6)) -
          0.67 * reveal -
          0.1 * impact -
          0.08 * boost -
          0.49 * tube -
          0.26 * arc -
          0.36 * wash,
        size * (1.22 + zoom * (1.84 + 7 * Math.sin(elevation))),
        onFoot,
      );
    target.set(
      p.x,
      p.height + T.MathUtils.lerp(0.23, size * 1.24, onFoot),
      p.z,
    );
    // Keep enough deck in frame for the paddle stroke on a narrow phone.
    const width = Math.max(0, 1 - aspect) * 0.68;
    const seatDistance = Math.max(1.16, 1.47 * zoom * Math.cos(elevation));
    const distance =
      back * (1 - quiet) +
      sit * seatDistance +
      paddle * 1.62 +
      cruise * (2.17 + 0.18 * sweep) +
      width * quiet;
    const level = base * 0.57 + p.height * 0.43;
    const seatHeight = 0.64 + zoom * (0.12 + Math.sin(elevation));
    const eyeY =
      y * (1 - quiet) +
      quiet * level +
      sit * seatHeight +
      paddle * 0.94 +
      cruise * 0.89;
    eye.set(p.x - dx * distance, eyeY + pitch, p.z - dz * distance);
    // A following swell can overtake the lens in the trough. Stay above
    // the actual displaced surface, including during a low barrel ride.
    if (p.wet && p.waterline) {
      eye.y = Math.max(eye.y, p.waterline(eye.x, eye.z) + 0.21);
      // A tall crest halfway to the tail can hide the rider even with a dry lens.
      if (
        p.encounter ||
        quiet > 0.001 ||
        Math.abs(glance) > 0.01 ||
        pitch < -0.01
      ) {
        const mid = p.waterline((eye.x + p.x) * 0.5, (eye.z + p.z) * 0.5);
        eye.y = Math.max(eye.y, 2 * (mid + 0.08) - target.y);
      }
    }
    const center = obstruction(target, obstacles, size * 0.3);
    let limit = p.wet ? 1 : center;
    // A branch can cover a shoulder even with a clear line to the spine.
    // Skip both extra probes once the camera is already in close-up.
    if (!p.wet && obstacles.length) {
      for (let side = -1; side <= 1 && limit * zoom >= 0.4; side += 2) {
        const width = side * size * 0.29;
        shoulder.set(p.x + dz * width, target.y + size * 0.2, p.z - dx * width);
        limit = Math.min(limit, obstruction(shoulder, obstacles, size * 0.3));
      }
    }
    clearance = Math.min(limit, clearance + (limit - clearance) * ease(7));
    const rise = center < 1 && p.wet ? 1.65 : 0;
    lift += (rise - lift) * ease(rise ? 13 : 3);
    camera.position.copy(eye);
    camera.position.y += lift;
    // Subtle kinetic shake on heavy impacts / Kraken casts and gentle stride
    // bob when jogging across an island beach (always skipped in reduced motion).
    if (!reduced) {
      const shake = impact * 0.085 + (p.boss?.casting ? 0.055 : 0);
      if (shake > 0.004) {
        const phaseShake = entry * 41 + speed * 19;
        camera.position.x += Math.sin(phaseShake) * shake;
        camera.position.y += Math.cos(phaseShake * 1.37) * shake * 0.72;
      }
      if (!p.wet && p.speed > 0.35) {
        camera.position.y += (p.footBob ?? 0) * size * 0.026;
      }
    }
    camera.position.lerp(target, 1 - clearance);
    const look = T.MathUtils.lerp(0.91, size * 1.4, onFoot);
    const facing = yaw + glance + orbit * onFoot + 0.16 * turn;
    target.set(
      p.x + Math.sin(facing) * look,
      base +
        T.MathUtils.lerp(
          0.385 +
            arena * 0.565 +
            0.29 * reveal +
            0.105 * arc +
            0.14 * swellAhead -
            0.06 * drop -
            0.16 * wash -
            0.085 * tube,
          size * 1.12,
          onFoot,
        ),
      p.z + Math.cos(facing) * look,
    );
    if (quiet) {
      // The low camera retains the horizon, with the glint offset from
      // the rider. For manual orbit, keep the pivot on the seated torso.
      const lead = 0.07 * sit + 0.24 * paddle + 0.48 * cruise;
      const side = 0.3 * portrait * cruise;
      target.x = T.MathUtils.lerp(target.x, p.x, quiet) + dx * lead - dz * side;
      target.z = T.MathUtils.lerp(target.z, p.z, quiet) + dz * lead + dx * side;
      target.y =
        T.MathUtils.lerp(target.y, level, quiet) +
        sit * 0.21 +
        paddle * 0.17 +
        cruise * 0.56;
    }
    if (!reduced && p.finale != null && p.finale >= 0) {
      // Swing wide on the launch side to keep the escaping board and mantle in frame.
      const blend =
        (0.78 + 0.22 * T.MathUtils.smoothstep(p.finale, 0, 1.3)) *
        (1 - T.MathUtils.smoothstep(p.finale, 2.4, 4.5));
      const dx = p.x - den.x,
        dz = p.z - den.z;
      const span = Math.hypot(dx, dz);
      const wide = (9 + span * 0.51) / Math.min(1, Math.max(0.52, aspect));
      shoulder.set(den.x + dx * 0.5, 1.6 + p.height * 0.42, den.z + dz * 0.5);
      target.lerp(shoulder, blend);
      // Clear the curling rear arm before settling beside the falling head.
      const sideAngle =
        den.yaw - 0.43 + 0.36 * T.MathUtils.smoothstep(p.finale, 0.3, 3.6);
      const overhead = 1 - T.MathUtils.smoothstep(p.finale, 1.4, 2.8);
      eye.set(
        shoulder.x + Math.cos(sideAngle) * wide,
        shoulder.y + wide * 0.48 + 6 * overhead,
        shoulder.z - Math.sin(sideAngle) * wide,
      );
      camera.position.lerp(eye, blend);
    }
    if (free && !quiet && !p.stunt && !p.kite && !p.dive) {
      const auto = 1 - T.MathUtils.smoothstep(Math.abs(glance), 0.02, 0.6);
      const dist = Math.hypot(p.x - sink.x, p.z - sink.z - 18);
      if (dist < 19) {
        const lift = auto * (1 - T.MathUtils.smoothstep(dist, 4, 19));
        eye.set(p.x - 3 * dx, 8.7, p.z - 3 * dz);
        camera.position.lerp(eye, lift);
        shoulder.set(
          p.x + 0.17 * (sink.x - p.x),
          p.height,
          p.z + 0.17 * (sink.z + 18 - p.z),
        );
        target.lerp(shoulder, lift);
      }
      for (const site of [falls, wind, glacier, pier]) {
        if (Math.abs(p.x - site.x) > 28) continue;
        const gate = site === falls ? 13 : site === glacier ? 8 : 19;
        const d = Math.hypot(p.x - site.x, p.z - site.z - gate);
        const shot =
          auto * (1 - T.MathUtils.smoothstep(d, 5, site === wind ? 28 : 20));
        if (shot > 0) {
          eye.set(p.x - 4.2 * dx, p.height + 1.22, p.z - 4.2 * dz);
          if (p.waterline)
            eye.y = Math.max(eye.y, p.waterline(eye.x, eye.z) + 0.34);
          camera.position.lerp(eye, shot);
          shoulder.set(
            p.x + dx,
            p.height + (site === wind ? 0.86 : site === pier ? 0.42 : 0.59),
            p.z + dz,
          );
          target.lerp(shoulder, shot);
        }
      }
    }
    // Frame the daylight beyond the opening and keep the lens beneath
    // the vault, even if a passing wave lifts the tail.
    if (p.wet && !p.dive && !p.stunt) {
      const roof = opening(camera.position.x, camera.position.z);
      if (roof) {
        const lateral = Math.abs(camera.position.x - passage.x);
        const maxY = lateral < 6 ? 2.33 - 0.25 * Math.min(2, lateral) : 3.05;
        camera.position.y -= roof * Math.max(0, camera.position.y - maxY);
      }
      if (free) target.y += 0.17 * opening(p.x + dx * 3, p.z + dz * 3);
    }
    // Crane up on approach to reveal the eye, closing in as the rider
    // slides below the rim. Keep free look and the reduced-motion view.
    const depth = p.dive ?? 0;
    const distanceToEye = Math.hypot(p.x - maelstrom.x, p.z - maelstrom.z - 16);
    if (distanceToEye < 17 && free && !quiet && !p.kite) {
      const weight =
        (1 - T.MathUtils.smoothstep(distanceToEye, 7, 17)) *
        (1 - depth) *
        (1 - T.MathUtils.smoothstep(Math.abs(glance), 0.03, 0.5));
      const reach = T.MathUtils.smoothstep(distanceToEye, 1, 7);
      eye.set(
        p.x - dx * (2.6 + reach),
        Math.max(p.height + 0.8, 2.5 + reach * 3.2),
        p.z - dz * (2.6 + reach),
      );
      camera.position.lerp(eye, weight);
      shoulder.set(
        p.x + 0.27 * (maelstrom.x - p.x),
        p.height + 0.12,
        p.z + 0.27 * (maelstrom.z + 16 - p.z),
      );
      target.lerp(shoulder, weight);
    }
    if (depth) {
      eye.set(p.x - 2.35 * dx, p.height + 0.35, p.z - 2.35 * dz);
      camera.position.lerp(eye, Math.min(1, depth * 1.8));
      eye.set(p.x + dx, p.height + 0.12, p.z + dz);
      target.lerp(eye, depth);
    }
    const entering = !deep.visible;
    deep.visible = depth > 0 && camera.position.y < -0.18;
    if (deep.visible) {
      if (!reef) {
        reef = diveReef(compact);
        deep.add(reef.root);
      }
      reef.update(dt, p.speed, entering, reduced);
      const time = (deep.material.uniforms.time.value += dt);
      deep.rotation.y = Math.atan2(dx, dz);
      for (let i = 0; i < shoal.count; i++) {
        const s = i * 13.73;
        const a = time * 0.52 + s * 0.04;
        const size = 0.09 + 0.04 * Math.sin(s);
        fish.position.set(
          3.25 * Math.sin(a) + 0.65 * Math.sin(s),
          0.68 + 0.45 * Math.sin(s * 1.74 + time),
          3.8 + 0.7 * Math.cos(s * 0.62),
        );
        fish.rotation.set(
          0,
          (Math.cos(a) > 0 ? 0 : Math.PI) + 0.35 * Math.sin(s + time * 10),
          0.08 * Math.cos(time * 4 + s),
        );
        fish.scale.setScalar(size);
        fish.updateMatrix();
        shoal.setMatrixAt(i, fish.matrix);
      }
      shoal.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < bubbles.count; i++) {
        const phase = (time * 0.44 + i * 0.618) % 1;
        const size =
          (0.006 + 0.008 * (1 + Math.sin(i * 134))) * Math.sin(Math.PI * phase);
        fish.position.set(
          2.8 * Math.sin(5.3 * i) + 0.14 * Math.sin(i + time * 2),
          phase * 4 - 2,
          0.7 + 3.5 * ((i * 0.417) % 1),
        );
        fish.scale.setScalar(size);
        fish.updateMatrix();
        bubbles.setMatrixAt(i, fish.matrix);
      }
      bubbles.instanceMatrix.needsUpdate = true;
    }
    if (p.kite) {
      const m = T.MathUtils.smoothstep(p.kite, 0, 1);
      const narrow = Math.max(0, 1 - aspect);
      const back = 3.47 + narrow * 4.6;
      const pan = (0.11 + narrow * 0.85) * (p.kiteSide ?? 0);
      shoulder.set(
        p.x - dx * back,
        p.height + 1.13 + p.air * 0.29,
        p.z - dz * back,
      );
      if (p.waterline)
        shoulder.y = Math.max(
          shoulder.y,
          p.waterline(shoulder.x, shoulder.z) + 0.24,
        );
      camera.position.lerp(shoulder, m);
      target.lerp(
        shoulder.set(
          p.x + dx * 0.8 + dz * pan,
          p.height + 1.2,
          p.z + dz * 0.8 - dx * pan,
        ),
        m,
      );
    }
    if (p.stunt && framing) {
      const kind = p.stunt,
        t = p.stuntAge ?? 0,
        f = p.stuntFlight ?? -1;
      let distance = 2.55,
        angle = 0.22,
        rise = 1.08,
        aim = 0.45,
        pan = 0;
      const narrow = Math.max(0, 1 - aspect);
      const along = p.stuntAlong ?? 0,
        drift = p.stuntVariant ?? 0,
        smooth = T.MathUtils.smoothstep;
      const apex = smooth(f, 0, 1.1) * (1 - smooth(f, 1.55, 3.1));
      if (kind === "escape") {
        const pass = smooth(along, 7, 15);
        angle = 0.06 + 1.72 * pass;
        distance = 3.34 + 1.65 * pass;
        rise = 0.83 + 1.62 * pass;
        aim = 0.86 - pass * 1.28;
      } else if (kind === "heli") {
        const leave = smooth(f, 0, 1.65),
          open = smooth(f, 1.4, 2.34);
        distance = 3.55 + 4.4 * narrow * (1 - leave) + 1.54 * open;
        pan = narrow * 1.28 * (1 - leave);
        angle = -1.11 + 1.53 * leave - 0.87 * open;
        rise = 0.57 + 2.75 * leave - 2 * open;
        aim = 0.38 + open * 1.03;
        // Look down past the rotor, then sweep down the cabin to
        // the normal release angle. Keep the rotor clear of phone controls.
        if (intro > 0) {
          const sweep = smooth(t, 0, 1.1);
          distance += intro * (1.45 + 1.6 * narrow);
          angle += intro * (-1.06 + 0.58 * sweep);
          rise += intro * (5.1 - 3.9 * sweep);
          aim -= 0.21 * intro;
          pan += 0.48 * intro;
        }
      } else if (kind === "monster") {
        distance = 4.32 - apex * 1.03;
        angle =
          0.38 +
          1.12 * smooth(along, 0, 6.75) -
          0.68 * smooth(f, 0, 1.8) -
          0.74 * smooth(f, 2, 4);
        rise = 0.89 + 2.15 * smooth(f, 1.12, 2.9);
        aim = 0.24 - 0.58 * apex + 0.74 * (1 - smooth(along, 2, 6));
      } else if (kind === "plane") {
        distance = 3.78 - 0.63 * apex + 1.44 * narrow * apex;
        angle = -0.14 - 0.94 * smooth(f, 0, 1.45) + 0.92 * smooth(f, 1.45, 3);
        rise = 1.24 + 0.43 * apex;
        aim = 0.7 - 0.43 * apex;
        pan = (0.55 + 0.32 * narrow) * apex;
      } else if (kind === "neon") {
        distance = 2.73;
        angle = 0.7 * Math.sin(t * 0.94);
        rise = 0.65 - 0.8 * apex;
        aim = 0.68;
      } else if (kind === "floater") {
        const track = smooth(along, 3, 10) * (1 - smooth(along, 13, 19));
        angle = 0.1 - (0.92 - 0.43 * narrow) * track;
        distance = 3.1 + 1.05 * track;
        rise = 1.24 + 0.62 * track;
        aim = 0.46 - 0.61 * track;
      } else if (kind === "rebound") {
        const arc = smooth(along, 4, 9) * (1 - smooth(along, 10, 15));
        const exit = smooth(along, 15, 21) * (1 - smooth(along, 22, 27));
        angle = 0.09 - 0.55 * arc + 0.94 * exit;
        distance = 3.42 + 0.52 * arc + 1.22 * exit;
        rise = 1.42 + 0.4 * arc + 0.83 * exit;
        aim = 0.74 - 0.61 * arc - 1.23 * exit;
      } else if (kind === "ring" || kind === "twin") {
        const pair = kind === "twin";
        const turn =
          smooth(along, 7, pair ? 13.7 : 12.5) *
          (1 - smooth(along, pair ? 14.5 : 13, 18));
        // Keep the entire hoop in frame across narrow phone screens.
        angle = 0.07 + (0.82 - 0.35 * narrow) * turn;
        distance =
          (pair ? 3.62 : 3.05) +
          1.52 * turn +
          2.15 * narrow * smooth(along, 3, 9) * (1 - smooth(along, 13, 18));
        rise = 1.36 + 0.58 * turn;
        aim = 1.04 - 1.12 * turn;
      } else if (kind === "lava") {
        angle = 0.25 + 1.02 * smooth(along, 4, 15) - 0.92 * smooth(f, 1.4, 2.8);
        rise = 1.21 + apex;
        aim = 1.34 - 1.64 * apex;
        distance = 4.3;
      } else {
        const lift = kind === "fire" ? smooth(f, 0, 0.86) : 0;
        distance = 1.68 + lift * 1.17;
        angle = lift * 1.17;
        rise = 0.58 + lift * 0.47;
        if (kind === "double") {
          const loop = Math.sin(Math.PI * smooth(along, 18, 23.5));
          rise += 0.62 * loop;
          aim += 0.64 * loop;
          pan = -0.42 * Math.sin(2 * Math.PI * smooth(along, 18, 23.5));
          distance += 0.31 * loop;
        }
      }
      angle += drift * apex * 0.17;
      distance += narrow * 1.7;
      // Smooth the chase independently of the look target so a fast
      // descent reveals the landing zone without losing the feet.
      const tight = kind === "fire" || kind === "double";
      shotHeight = cut
        ? p.height
        : T.MathUtils.lerp(shotHeight, p.height, ease(tight ? 18 : 9));
      shotHeight = T.MathUtils.clamp(
        shotHeight,
        p.height - 0.37,
        p.height + 0.51,
      );
      shotYaw = cut
        ? p.heading
        : shotYaw +
          Math.atan2(
            Math.sin(p.heading - shotYaw),
            Math.cos(p.heading - shotYaw),
          ) *
            ease(11);
      const look = shotYaw + angle;
      const fall = dropping * smooth(p.air, 0.15, 1.5);
      rise += 0.34 * fall - 0.13 * load - 0.15 * shock;
      aim -= 0.33 * fall + 0.08 * load;
      distance += 0.15 * fall - 0.16 * load + 0.19 * shock;
      const lead =
        (tight ? 0.1 : 0.29) *
        smooth(p.speed, 2, 13) *
        (1 - 0.75 * Math.abs(Math.sin(angle)));
      eye.set(
        p.x - distance * Math.sin(look),
        shotHeight + rise,
        p.z - distance * Math.cos(look),
      );
      if (p.waterline)
        eye.y = Math.max(eye.y, p.waterline(eye.x, eye.z) + 0.23);
      camera.position.lerp(eye, framing);
      shoulder.set(
        p.x - pan * Math.cos(look) + lead * Math.sin(p.heading),
        p.height + aim + 0.16 * (shotHeight - p.height),
        p.z + pan * Math.sin(look) + lead * Math.cos(p.heading),
      );
      target.lerp(shoulder, framing);
    }
    camera.lookAt(target);
    if (tracking && !shot)
      camera.rotateZ(
        0.034 * turn * (1 - flight) * (1 - tube) * Math.min(1, aspect),
      );
    if (shot)
      camera.rotateZ(
        shot *
          (0.029 * p.lean +
            0.016 *
              Math.sin(shotTime * 2.3) *
              T.MathUtils.smoothstep(p.air, 0.4, 1.5)),
      );
    camera.updateMatrixWorld();
    sky.position.copy(camera.position);
    const u = sky.material.uniforms,
      weather = p.weather;
    const storm = weather?.strength ?? 0;
    u.storm.value = storm;
    u.front.value = weather?.front ?? 0;
    u.darkness.value = weather?.darkness ?? 0;
    u.flash.value = !reduced && weather ? weather.flash : 0;
    u.strike.value = weather?.bolt ?? 0;
    if (weather)
      u.bearing.value.set(Math.sin(weather.bearing), Math.cos(weather.bearing));
    if (!reduced) u.drift.value += dt * (0.027 + storm * 0.21);
    if (!reduced) skyClock += dt;
    // Update ambient orbital satellite flyby (always visible at dusk/night, subtle by day).
    const satPhase = (skyClock * 0.042) % 1;
    const satArc = (satPhase - 0.5) * Math.PI * 0.92;
    satGroup.position.set(
      Math.sin(satArc) * 56,
      20 + Math.cos(satArc) * 24,
      Math.cos(satArc) * 24 - 16,
    );
    satGroup.rotation.set(0, 0.42, -satArc * 0.72);
    satGroup.visible = !deep.visible && u.storm.value < 0.7;
    satTail.material.opacity = 0.2 + 0.35 * u.moon.value;

    // Periodic distant orbital rocket launch (12s ascent every 42s).
    const launchCycle = skyClock % 42;
    launchPlume.visible = !deep.visible && launchCycle < 12;
    if (launchPlume.visible) {
      const pLaunch = launchCycle / 12;
      const easeUp = pLaunch * pLaunch;
      launchPlume.position.set(
        -28 + easeUp * 11,
        1.5 + easeUp * 38,
        -46 + easeUp * 6,
      );
      launchPlume.rotation.z = -0.14 - easeUp * 0.45;
      const fade = Math.sin(Math.PI * pLaunch);
      launchPlume.scale.set(
        0.8 + 0.5 * fade,
        0.65 + 1.25 * pLaunch,
        0.8 + 0.5 * fade,
      );
      launchPlume.material.opacity = 0.78 * fade;
      launchTip.material.opacity = 0.95 * fade;
    }
    polar = polarWeight(p.x, p.z);
    u.north.value = polar;
    // Leave a short dry band at the snow line. Storm gusts blow a
    // denser flurry across the same course as the warm ocean's rain.
    const snow = T.MathUtils.smoothstep(polar, 0.26, 0.9);
    const amount =
      T.MathUtils.smoothstep(storm, 0.16, 0.88) *
      (1 - T.MathUtils.smoothstep(polar, 0, 0.26));
    flakes.update(
      dt,
      deep.visible || reduced
        ? 0
        : snow * (0.85 + 0.15 * storm) * (1 - 0.7 * p.cover),
      weather?.gust ?? 0,
    );
    rain.visible = !deep.visible && !reduced && amount > 0;
    if (rain.visible) {
      rain.material.uniforms.clock.value = weather?.time ?? 0;
      rain.material.uniforms.amount.value =
        amount * (1 + 0.6 * (weather?.gust ?? 0)) * (1 - 0.62 * p.cover);
      rain.geometry.instanceCount = Math.ceil(
        rain.geometry.getAttribute("drop").count *
          amount *
          (lowPower ? 0.55 : 1),
      );
    }
  }
  function light(warm: number, glow: number) {
    sky.material.uniforms.sunset.value = warm;
    sky.material.uniforms.moon.value = glow;
    fog.color.copy(day).lerp(dusk, warm).lerp(night, glow);

    const u = sky.material.uniforms;
    const cold = polar * (1 - 0.78 * warm);
    fog.color.lerp(coldColor.copy(iceDay).lerp(iceNight, glow), cold);
    stormHaze.copy(mist).lerp(darkMist, glow);
    fog.color.lerp(stormHaze, u.storm.value);
    fog.color.lerp(darkMist, 0.92 * u.darkness.value);
    rain.material.uniforms.moon.value = glow;
    flakes.snow.material.uniforms.moon.value = glow;
    high.copy(blue).lerp(twilight, warm).lerp(zenith, glow);
    high.lerp(coldColor.copy(iceSky).lerp(iceZenith, glow), cold);
  }
  return {
    camera,
    fog,
    sky,
    dispose() {
      field.dispose();
      flakes.snow.geometry.dispose();
      flakes.snow.material.dispose();
      for (const batch of [shoal, bubbles]) {
        batch.dispose();
        batch.geometry.dispose();
        batch.material.dispose();
      }
      reef?.dispose();
      deep.geometry.dispose();
      deep.material.dispose();
    },
    follow,
    light,
    glanceBy,
    releaseGlance,
    lookAround,
    zoomStreet,
    recenter() {
      orbit = elevation = 0;
      zoom = 1;
    },
    get seated() {
      return seated;
    },
    get closeUp() {
      return clearance * zoom < 0.4;
    },
  };
}

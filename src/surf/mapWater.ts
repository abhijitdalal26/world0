import { shelfColour, shelterVertex } from "./wildCoasts";
import { funnelVertex, funnelColor } from "./tides";
import { breakingLips } from "./breakingLips";
import type { StuntRun } from "./stuntRuns";
import { giantVertex, regionalColor, oceanRegions } from "./oceanRegions";
import * as T from "three";
import { mapBarrel } from "./mapBarrel";
import { railWake } from "./coast";
import { createSpray } from "./spray";
import { boardYaw, surface, swells, sweep, type Ride } from "./ride";
import type { Island } from "../layout";
import {
  flatSlam,
  slamSurface,
  slamShader,
  slamVertex,
  slamFragment,
} from "./slamWave";
import { waveCode } from "./waveShader";
import { frostGLSL, kickers } from "./polar";
import { wetSand } from "./wetSand";
import { waterLight } from "./waterLight";

export const riderScale = 0.32;
export const swellHeight = 0.235;
const [amplitude, kx, kz, speed] = swells[0];
const windowSize = 40,
  pixels = 256;
// One 64 KiB nearest-filtered lookup supplies all four lattice corners
// to both value noise and its analytic slopes, including across the seam.
function noiseTile() {
  const size = 128;
  const bytes = new Uint8Array(size * size * 4);
  let seed = 9173;
  for (let i = 0; i < bytes.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    bytes[i] = seed >>> 24;
  }
  const cell = (x: number, y: number) => 4 * ((x % size) + size * (y % size));
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = cell(x, y);
      bytes[i + 1] = bytes[cell(x + 1, y)];
      bytes[i + 2] = bytes[cell(x, y + 1)];
      bytes[i + 3] = bytes[cell(x + 1, y + 1)];
    }
  const tile = new T.DataTexture(bytes, size, size);
  tile.wrapS = tile.wrapT = T.RepeatWrapping;
  tile.needsUpdate = true;
  return tile;
}

export function ridingWater(
  islands: Island[],
  compact = globalThis.matchMedia?.("(pointer: coarse)").matches ?? false,
) {
  const tile = compact ? noiseTile() : null;
  // A local depth mask is drawn from the exact atlas shorelines. Share its
  // bilinear samples with the board so both settle onto the same beach.
  const stamp = document.createElement("canvas");
  stamp.width = stamp.height = pixels;
  const brush = stamp.getContext("2d", { willReadFrequently: true })!;
  const tex = new T.CanvasTexture(stamp);
  tex.flipY = false;
  tex.generateMipmaps = false;
  tex.minFilter = T.LinearFilter;
  let ox = Infinity,
    oz = Infinity,
    mask = new Uint8ClampedArray(pixels * pixels * 4);
  const bounds = new T.Vector2(),
    rider = new T.Vector4(),
    travel = new T.Vector4(),
    splash = new T.Vector4(),
    splashAxis = new T.Vector2();
  // Keep the same central 40 cells on phones. Skip alternate rows
  // beyond them until the six horizon strips on either side.
  const segments = compact ? 92 : 128;
  const geometry = new T.PlaneGeometry(2, 2, segments, segments);
  geometry.rotateX(-Math.PI / 2);
  const pos = geometry.attributes.position;
  function spacing(n: number) {
    const index = Math.round((Math.abs(n) * segments) / 2);
    const v =
      (compact && index > 20 ? Math.min(2 * index - 20, index + 18) : index) /
      64;
    return (
      Math.sign(n) *
      (v < 0.9 ? v * 14 : 12.6 + Math.pow((v - 0.9) * 10, 3) * 1600)
    );
  }
  for (let j = 0; j < pos.count; j++)
    pos.setXYZ(j, spacing(pos.getX(j)), 0, spacing(pos.getZ(j)));
  const material = new T.ShaderMaterial({
    defines: compact ? { WATER_TILE: 1 } : {},
    uniforms: {
      waterTile: { value: tile },
      storm: { value: new T.Vector3(0, 0, 1) },
      darkness: { value: 0 },
      haze: { value: new T.Color(0xc6eaf4) },
      lair: { value: new T.Vector3() },
      attack: { value: new T.Vector4() },
      depthMask: { value: tex },
      origin: { value: bounds },
      rider: { value: rider },
      travel: { value: travel },
      splash: { value: splash },
      splashAxis: { value: splashAxis },
      show: { value: new T.Vector3() },
      bay: { value: new T.Vector3() },
      t: { value: 0 },
      night: { value: 0 },
      warm: { value: 0 },
    },
    vertexShader: `
      uniform vec3 lair;
      uniform vec4 attack;
      ${slamShader}
      uniform sampler2D depthMask; uniform vec2 origin; uniform vec4 rider; uniform vec3 storm; uniform float t;varying vec3 world;
      varying float wet,phase,swell;varying vec2 tilt;
      void main(){world=(modelMatrix*vec4(position,1.)).xyz;vec2 p0=world.xz/${riderScale};
        float h=0.;vec2 slope=vec2(0.);${waveCode}
        ${giantVertex}
        ${funnelVertex}
        ${shelterVertex}
        wet=texture2D(depthMask,(world.xz-origin)/${windowSize.toFixed(1)}+.5).r;
        // Fade geometry around the unsnapped rider. Keep dry ground at
        // zero height even while the shore colour fades in the distance.
        float nearRide=1.-smoothstep(9.,12.,distance(world.xz,rider.xy));
        swell=wet*nearRide;
        wet=mix(1.,wet,nearRide);
        swell*=storm.z;
        world.y=h*${swellHeight}*swell;tilt=slope*${swellHeight / riderScale}*swell;
        ${slamVertex}
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}
    `,
    fragmentShader: `
      ${slamShader}
      uniform sampler2D depthMask; uniform vec2 origin;
      uniform vec3 haze,lair,storm,bay,show;uniform vec4 attack;uniform vec4 rider,travel,splash;uniform vec2 splashAxis;uniform float t,night,warm,darkness;varying vec3 world;varying vec2 tilt;
      varying float wet,phase,swell;${waterLight}
      ${frostGLSL}
      void main(){
        vec3 at=world/${riderScale};at.y=world.y/${swellHeight};
        float footprint=max(length(dFdx(at.xz)),length(dFdy(at.xz)));
        float detail=1.-smoothstep(.035,.19,footprint);
        vec3 eye=normalize(cameraPosition-world);
        // Two skewed wind fields break up the reflection, and drive
        // turbulence at the board, without painting streaks on the water.
        vec2 windUV=mat2(.91,.414,-.414,.91)*at.xz;
        float grain=noise(windUV*vec2(1.65,3.78)+vec2(t*.38,-t*.87));
        float ripple=noise(mat2(.72,-.694,.694,.72)*at.xz*vec2(3.1,5.4)+vec2(grain-t*.49,t*.94));
        vec2 wind=(vec2(grain,ripple)-.5)*detail;
        // Past the dense geometry the horizon mesh is almost flat. Carry
        // the long swell forward as filtered shading, never moving the
        // actual waterline where the island mask no longer has coverage.
        vec2 grade=tilt;
        if(storm.x>0. && detail>0.){
          // Wind streaks on the face and short, broken glints from rainfall.
          grade+=storm.x*(wind*.14+.046*detail*chopSlope(windUV*vec2(2.,5.)+vec2(-2.,.1)*t));
        }
        float wavePhase=phase;
        float strength=swell/storm.z;
        float farSea=smoothstep(9.,12.,distance(world.xz,rider.xy));
        if(farSea>0.){
          vec2 k=vec2(${kx},${kz}),bendK=vec2(${sweep.x},${sweep.z});
          float bend=dot(at.xz,bendK)-t*${sweep.speed};
          wavePhase=dot(at.xz,k)-t*${speed}+${sweep.amplitude}*sin(bend);
          float shape=sin(wavePhase);
          float level=farSea*(1.-smoothstep(.55,3.2,footprint));
          vec2 direction=k+${sweep.amplitude}*cos(bend)*bendK;
          grade+=storm.z*direction*${(amplitude * swellHeight) / riderScale}*level*cos(wavePhase)*(1.+.72*shape);
          at.y+=level*${amplitude}*(shape-.18+.36*shape*shape);
          strength+=level*.63;
        }
        // Approximate the island silhouette along a short reflected ray.
        // The existing shore mask gives green occlusion in the lee of
        // each island, fading before the edge of the local depth window.
        vec3 ray=reflect(-eye,normalize(vec3(-grade.x,1.,-grade.y)));
        vec2 probe=world.xz+ray.xz*clamp(.58/max(.1,ray.y),.5,1.96)+wind*.62;
        float coast=1.-texture2D(depthMask,(probe-origin)/${windowSize.toFixed(1)}+.5).r;
        coast*=1.-smoothstep(7.,11.,distance(world.xz,rider.xy));
        vec3 c=waterLight(at,grade,wavePhase,footprint,eye,wind,strength,coast,warm,night);
        float cold=polarWeight(world.xz);
        // Retain sky reflections, breaking foam and the path of the sun.
        vec3 oceanBlue=vec3(.44*c.r,.56*c.g+.10*c.b,.92*c.b+.07*c.g);
        c=mix(c,oceanBlue,cold*(1.-smoothstep(.26,.85,c.r)));
        if(wet<1.){
          // Light scattered from sand in the shallows. The run-up surges
          // with each passing swell, leaving fragments behind as it ebbs.
          float surge=.5+.5*sin(phase);
          float sand=1.-smoothstep(.02,.87,wet);
          // Sunlit caustics are strongest over the sandy shelf, before
          // the foam at the edge obscures the bottom.
          float shell=noise(windUV*.72+vec2(grain*.58-.17*t,ripple*.44+.08*t));
          float band=1.-smoothstep(.015,.083,abs(shell+.16*(grain-.5)-.51));
          float clear=smoothstep(.06,.37,wet)*(1.-night)*detail;
          vec3 shoal=mix(vec3(.012,.42,.45),vec3(.43,.76,.55),sand*sand);
          shoal=mix(shoal,mix(vec3(.024,.24,.36),vec3(.41,.78,.86),sand),cold);
          shoal+=vec3(.23,.26,.14)*band*clear;
          shoal*=.91+.20*shell;
          c=mix(c,shoal,(1.-wet)*(.78+.14*wind.x));
          float grains=noise(at.xz*vec2(14.,16.)+vec2(ripple,t*.58));
          float bubbles=.41*grain+.29*ripple+.30*mix(.5,grains,detail);
          float runup=wet-.27+.16*surge+.29*(bubbles-.5);
          float edge=1.-smoothstep(.022,.062,abs(runup));
          float wash=(1.-smoothstep(.02,.36,abs(runup)))*smoothstep(.49,.595,bubbles);
          // A translucent belt of aerated water trails the stronger white edge.
          float cells=1.-smoothstep(.012,.069,abs(.64*shell+.36*grains-.51));
          float swash=clamp(edge*(.26+.7*bubbles)+wash*(.51+.49*cells),0.,1.);
          c=mix(c,vec3(.41,.84,.81),.28*wash*(1.-swash));
          c=mix(c,vec3(.9,.99,.96),swash);
        }
        // Bound the rail and rider shading to their actual footprint.
        if(distance(world.xz,rider.xy)<1.6){
        vec2 d=world.xz-rider.xy,dir=vec2(sin(rider.z),cos(rider.z));
        vec2 b=vec2(dot(d,dir),dot(d,vec2(dir.y,-dir.x)));
        // Narrow contact under the rail and softer rider shadow away from
        // the sun. Break up the edge with the same ripples as the reflection.
        vec2 hullShade=b/vec2(.39,.10);
        vec2 shadowAxis=vec2(.4,-.84);
        vec2 sh=vec2(dot(d,shadowAxis)-.21,dot(d,vec2(.84,.4)))+wind*.058;
        sh/=vec2(.27,.108);
        c*=1.-rider.w*(.48*exp(-dot(hullShade,hullShade))+.31*exp(-dot(sh,sh)));
        // Trail the actual velocity even when the board lands switch.
        float aft=-dot(d,travel.xy);
        float side=dot(d,vec2(travel.y,-travel.x));
        // The tail yaws out in a carve, but the wake continues along the
        // path. Blend back from the deck outline into the departing foam.
        float railOffset=side+aft*travel.z*(.09+.11*travel.w);
        float keel=mix(railOffset,side,smoothstep(.19,.53,aft));
        float load=1.-travel.z*sign(keel)*.64;
        float span=.108+max(0.,aft-.19)*.165+.025*(grain-.5);
        float churn=1.-smoothstep(.01,.095*load,abs(abs(keel)-span));
        float wash=churn*smoothstep(-.19,.13,aft)*(1.-smoothstep(.31,.60,aft));
        float turbulence=travel.w*load*(.32+.68*smoothstep(.2,.75,grain+ripple*.2));
        if(wash>0. && travel.w>0.){
          float spray=noise(at.xz*36.+vec2(grain*3.,t*2.3));
          float bubbles=smoothstep(.26,.71,spray+.22*(ripple-.5));
          float film=1.-smoothstep(.014,.096,abs(.61*spray+.39*grain-.49));
          float aeration=min(1.,wash*turbulence);
          c=mix(c,vec3(.33,.8,.78),.44*aeration);
          c=mix(c,vec3(.91,.99,.98),min(1.,aeration*(.08+.85*bubbles+.48*film)));
        }
        }
        // Leave a short-lived, broken whitewater ring at the real point
        // of contact. The rider can accelerate away from it immediately.
        float age=t-splash.z;
        if(splash.w>0. && age>=0. && age<.85 && distance(world.xz,splash.xy)<1.4){
          // A board lands lengthwise. Start from its actual footprint
          // and let the displaced water peel out across both rails.
          vec2 delta=world.xz-splash.xy;
          float along=dot(delta,splashAxis);
          float across=dot(delta,vec2(splashAxis.y,-splashAxis.x));
          float hull=.245*(1.-smoothstep(.0,.56,age));
          vec2 q=vec2(max(0.,abs(along)-hull),across);
          float radius=length(q)+(.056+.16*age)*(grain-.5);
          float ring=.092+age*(.65+splash.w*.86-.62*age);
          float rim=1.-smoothstep(.012,.10+.07*age,abs(radius-ring));
          float boil=1.-smoothstep(.04,ring+.09,radius);
          float energy=splash.w*(1.-smoothstep(.08,.85,age))*smoothstep(.03,.54,wet);
          // The rim fragments into bubbles before the center clears.
          // Advect the noise away from the impact rather than with the board.
          float fleck=noise(delta*(43.-age*15.)+wind*2.);
          float lace=smoothstep(.23,.69,fleck+.42*(ripple-.5));
          float foam=max(rim,boil*(1.-smoothstep(0.,.48,age)));
          c=mix(c,vec3(.86,.98,.96),energy*foam*(.19+.81*lace));
        }
        if(storm.x>0.){
          vec3 dark=c*vec3(.46,.57,.65)+vec3(.009,.018,.023);
          float spindrift=smoothstep(.66,.98,sin(wavePhase))*smoothstep(.46,.78,grain*.63+ripple*.37);
          float scud=noise(windUV*vec2(.23,1.44)+vec2(1.84*t,.21*t));
          float stream=smoothstep(.56,.87,.64*scud+.36*grain)*smoothstep(.16,.78,sin(wavePhase));
          dark=mix(dark,vec3(.63,.8,.85),min(.91,(spindrift*.68+.44*stream)*strength));
          c=mix(c,dark,storm.x);
        }
        if(lair.z>0. && distance(world.xz,lair.xy)<7.){
          vec2 local=world.xz-lair.xy;
          float radius=length(local);
          float shade=1.-smoothstep(2.,7.,radius);
          float angle=atan(local.x,local.y);
          float swirl=noise(2.2*local+vec2(.75*t,grain));
          float wash=radius+.39*sin(angle*8.+t)+.6*swirl;
          float foam=1.-smoothstep(.03,.56,abs(wash-(2.96+.69*fract(.57*t))));
          float rings=.5+.5*cos(wash*6.-4.*t);
          c*=1.-.43*shade;
          c=mix(c,vec3(.84,1.,.98),min(1.,foam+shade*rings*swirl)*.91);
          c+=vec3(.4,.075,.01)*shade*swirl*rings;
        }
        c=mix(c,c*vec3(1.12,.77,.61),warm*.65);
        c=mix(c,c*vec3(.12,.17,.36),night*.89);
        c*=mix(vec3(1.),vec3(.12,.19,.35),darkness*(1.-.65*night));
        c+=storm.y*vec3(.13,.18,.23)*(.27+grain*.63);
        // Spilling sections run along the crest and leave patchy foam
        // on the downhill side. Strong gusts break up longer sections.
        if(strength>.03 && detail>.01){
          float section=.5+.5*sin(dot(world.xz,vec2(.66,-.30))+.79*t+2.*grain);
          float spill=smoothstep(.58-.38*storm.x,.94,section);
          float shoulder=smoothstep(.88-.23*storm.x,1.,sin(wavePhase+.24));
          float flakes=.63*grain+.37*ripple;
          float lace=smoothstep(.32,.73,flakes);
          float veil=1.-smoothstep(.012,.074,abs(flakes-.48));
          lace=min(1.,lace+.37*veil*detail);
          vec3 spray=mix(vec3(.84,.99,.97),vec3(.34,.56,.66),max(night,darkness));
          c=mix(c,spray,spill*shoulder*lace*detail*min(1.,strength)*(.41+.50*storm.x));
        }
        // Whitecaps gather on the steepest crests, behind the attack signals.
        if(darkness>0. && swell>0.){
          float lip=smoothstep(.84,1.,sin(wavePhase));
          float froth=smoothstep(.37,.83,grain*.7+ripple*.3);
          c=mix(c,vec3(.54,.81,.93),darkness*lip*froth*strength*.63);
        }
        // attack = pattern, front radius, locked bearing, time since impact
        if(attack.x>0.){
          vec2 delta=world.xz-lair.xy;
          float d=length(delta);
          float a=atan(delta.x,delta.y)-attack.z;
          float edge=d-attack.y;
          float crest=1.-smoothstep(.025,.52,abs(edge+.18*(grain-.5)));
          float fade=1.-smoothstep(22.,26.,d);
          if(attack.x==1.){
            ${slamFragment}
          }else if(attack.x==2.){
            float lane=cos(8.*a);
            float band=smoothstep(.18,.54,lane+.12*(grain-.5));
            float outline=1.-smoothstep(.01,.18,abs(lane-.38));
            float trail=smoothstep(-2.,0.,edge);
            c=mix(c,vec3(.045,.009,.11),fade*band*trail*.88);
            c+=vec3(.55,.19,.91)*fade*trail*(outline*.67+band*(crest+grain*.24));
          }else{
            if(attack.x==3. && attack.w<0.){
              float curl=sin(a*5.+d*1.62+t*6.+.6*grain);
              c=mix(c,vec3(.13,.94,.88),fade*smoothstep(.72,1.,curl)*(.23+.53*grain));
            }
            if(attack.y>0.){
              float foam=smoothstep(-1.5,0.,edge)*(1.-step(0.,edge))*grain;
              c=mix(c,vec3(1.,.91,.7),fade*min(1.,crest+foam));
              // Draw the ring on the displaced water at the collision radius.
              // A level torus would disappear inside the larger swells.
              float rim=1.-smoothstep(.11,.28,abs(edge));
              c=mix(c,vec3(1.,.22,.025),rim*fade);
            }else{
              float warning=abs(d-3.6-.16*sin(16.*t));
              c=mix(c,vec3(1.,.28,.04),(1.-smoothstep(.04,.17,warning))*(.65+.3*sin(15.*t)));
            }
          }
        }
        ${regionalColor}
        ${funnelColor}
        ${shelfColour}
        if(show.x>0.){
          vec2 wakeOffset=world.xz-rider.xy;
          float aft=-dot(wakeOffset,travel.xy);
          float side=dot(wakeOffset,vec2(travel.y,-travel.x));
          float sparkle=smoothstep(.33,.84,.58*ripple+.42*grain);
          float chroma=.5+.5*sin(world.x*1.18+t*.84+grade.x*4.);
          float ribbon=pow(max(0.,.5+.5*sin(2.35*world.x+grade.x*5.+.7*t)),3.);
          vec3 skyglow=mix(vec3(.018,.52,.43),vec3(.38,.043,.65),chroma);
          c+=skyglow*show.x*ribbon*(.042+.52*sparkle)*smoothstep(.0,1.6,length(wakeOffset));
          float edge=1.-smoothstep(.0,.28,abs(abs(side)-.28-max(0.,aft)*.21));
          float wake=edge*smoothstep(0.,.28,aft)*(1.-smoothstep(.4,4.,aft))*rider.w;
          c+=show.x*(vec3(.006,.62,.94)*smoothstep(.12,.73,length(grade))*sparkle+
              vec3(.87,.025,.52)*wake*(.34+sparkle));
        }
        if(show.y>0.){
          float glint=pow(max(0.,1.-.29*abs(world.x-show.z)),2.)*smoothstep(.31,.78,grain);
          c+=vec3(.9,.14,.012)*show.y*glint;
        }
        c=mix(c,haze,smoothstep(8.,34.,distance(cameraPosition,world)));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.name = "Atlas coastal water";
  mesh.frustumCulled = false;
  // Fill the depth buffer with opaque land before shading the open water.
  mesh.renderOrder = 1;
  function prepare(x: number, z: number) {
    if (Math.abs(x - ox) < 6 && Math.abs(z - oz) < 6) return;
    ox = Math.round(x / 6) * 6;
    oz = Math.round(z / 6) * 6;
    bounds.set(ox, oz);
    const scale = pixels / windowSize;
    brush.fillStyle = "white";
    brush.fillRect(0, 0, pixels, pixels);
    brush.fillStyle = "black";
    brush.strokeStyle = "black";
    brush.shadowColor = "black";
    brush.shadowBlur = 13;
    brush.lineWidth = 3;
    for (const island of islands) {
      if (
        Math.abs(island.x - ox) > island.outer + 22 ||
        Math.abs(island.z - oz) > island.outer + 22
      )
        continue;
      brush.beginPath();
      island.points.forEach(([a, b], j) => {
        const u = (island.x + a - ox) * scale + pixels / 2,
          v = (island.z + b - oz) * scale + pixels / 2;
        if (j) brush.lineTo(u, v);
        else brush.moveTo(u, v);
      });
      brush.closePath();
      brush.fill();
      brush.stroke();
    }
    // Break the swell around each anchored slab. The shared mask keeps
    // the rendered crest and board physics below the takeoff edge.
    {
      brush.fillStyle = brush.shadowColor = "#292929";
      for (const a of kickers) {
        if (Math.abs(ox - a.x) > 28 || Math.abs(oz - a.z) > 28) continue;
        const cx = a.x - (a.dx * a.length) / 2,
          cz = a.z - (a.dz * a.length) / 2;
        const w = a.dx ? a.length : a.width,
          h = a.dx ? a.width : a.length;
        brush.fillRect(
          (cx - w / 2 - ox) * scale + pixels / 2,
          (cz - h / 2 - oz) * scale + pixels / 2,
          w * scale,
          h * scale,
        );
      }
    }
    brush.shadowBlur = 0;
    mask.set(brush.getImageData(0, 0, pixels, pixels).data);
    tex.needsUpdate = true;
  }
  // The board, spray and wake all sample the same softened shoreline.
  function depthAt(x: number, z: number) {
    if (Math.abs(x - ox) > 19 || Math.abs(z - oz) > 19) return 1;
    const u = ((x - ox) * pixels) / windowSize + pixels / 2 - 0.5,
      v = ((z - oz) * pixels) / windowSize + pixels / 2 - 0.5;
    const i = Math.floor(u),
      j = Math.floor(v),
      a = u - i,
      b = v - j;
    const sample = (col: number, row: number) =>
      mask[4 * (col + pixels * row)] / 255;
    return (
      (1 - b) * ((1 - a) * sample(i, j) + a * sample(i + 1, j)) +
      b * ((1 - a) * sample(i, j + 1) + a * sample(i + 1, j + 1))
    );
  }
  const group = new T.Group(),
    effects = new T.Group();
  const tube = mapBarrel(
    material,
    depthAt,
    riderScale,
    swellHeight,
    windowSize,
  );
  let secondTube: ReturnType<typeof mapBarrel> | undefined;
  const lips = breakingLips(compact);
  group.add(mesh, effects, tube.mesh, lips.mesh);
  effects.scale.set(riderScale, swellHeight, riderScale);
  const depth = (x: number, z: number) =>
    depthAt(x * riderScale, z * riderScale);
  const wake = railWake(
    effects,
    material.uniforms.t,
    depth,
    material.uniforms.night,
  );
  const spray = createSpray(
    effects,
    Math.random,
    depth,
    riderScale,
    material.uniforms.night,
  );
  const footShade = new T.Vector4();
  let attackTime = 0;
  function slamAt(x: number, z: number, t = attackTime) {
    const attack = material.uniforms.attack.value;
    if (attack.x !== 1) return flatSlam;
    const center = material.uniforms.lair.value;
    return slamSurface(
      x - center.x,
      z - center.y,
      attack.w + (t - attackTime),
      attack.z,
    );
  }
  return {
    weather(strength: number, flash: number, factor: number, darkness = 0) {
      material.uniforms.darkness.value = darkness;
      material.uniforms.storm.value.set(strength, flash, factor);
      effects.scale.y = swellHeight * factor;
    },
    get amplitude() {
      return effects.scale.y;
    },
    // The rider samples both ends of each physics tick during flight.
    // Anchor forecasts to the simulation time of the last attack uniform.
    syncSlam(time: number) {
      attackTime = time;
    },
    slamAt,
    footShade,
    group,
    material,
    barrel: tube.state,
    beach: wetSand(material.uniforms.t, riderScale, footShade),
    depthAt,
    // Physics runs in board lengths. Convert the same displaced water
    // used by the shader into those units for wave drive and takeoff.
    sample(x: number, z: number, t: number) {
      prepare(x * riderScale, z * riderScale);
      const w = surface(x, z, t),
        wet = depth(x, z),
        scale = (wet * effects.scale.y) / riderScale;
      w.height *= scale;
      w.heightRate *= scale;
      w.dx *= scale;
      w.dz *= scale;
      w.crest *= wet;
      w.faceDrive *= wet;
      const impact = slamAt(x * riderScale, z * riderScale, t);
      w.height += impact.height / riderScale;
      w.heightRate += impact.heightRate / riderScale;
      w.dx += impact.dx;
      w.dz += impact.dz;
      return w;
    },
    heightAt(x: number, z: number) {
      const distance = Math.hypot(x - rider.x, z - rider.y);
      if (distance >= 12) return 0;
      const near = 1 - T.MathUtils.smoothstep(distance, 9, 12);
      const wet = depthAt(x, z);
      return (
        surface(x / riderScale, z / riderScale, material.uniforms.t.value)
          .height *
          effects.scale.y *
          wet *
          near +
        slamAt(x, z).height * near
      );
    },
    dispose: () => {
      tex.dispose();
      tile?.dispose();
      lips.dispose();
    },
    reset() {
      material.uniforms.attack.value.set(0, 0, 0, 0);
      tube.reset();
      secondTube?.reset();
      spray.clear();
      splash.set(0, 0, 0, 0);
    },
    update(
      ride: Ride,
      land: boolean,
      dt: number,
      impact: number,
      inDen = false,
      run?: StuntRun,
      reduced = false,
    ) {
      const x = ride.x * riderScale,
        z = ride.z * riderScale;
      prepare(x, z);
      const cell = compact ? 28 / 64 : 28 / 128;
      mesh.position.set(
        Math.round(x / cell) * cell,
        0,
        Math.round(z / cell) * cell,
      );
      material.uniforms.t.value = ride.elapsed;
      const zone = (i: number) =>
        1 -
        T.MathUtils.smoothstep(
          Math.hypot(
            x - oceanRegions[i].x,
            (z - oceanRegions[i].z - 18) * 0.55,
          ),
          10,
          16,
        );
      material.uniforms.bay.value.set(
        zone(3),
        zone(5),
        run?.site?.kind === "monster" ? run.mix : zone(1),
      );
      // Keep the ground wake off the water while the board rides the loop
      // or the Kraken rail. The foam trail is drawn at the board instead.
      const loop = run && !reduced ? run.inverted : 0;
      const lift =
        ride.air +
        ((run?.armHeight ?? 0) + 0.87 * (1 - Math.cos(loop * Math.PI * 2))) /
          riderScale;
      rider.set(x, z, boardYaw(ride), land ? 0 : 1 / (1 + lift * 3));
      lips.update(
        x,
        z,
        ride.elapsed,
        material.uniforms.night.value,
        this.heightAt,
        reduced,
      );
      const kind = run?.site?.kind;
      material.uniforms.show.value.set(
        kind === "neon" ? run!.mix : 0,
        kind === "fire" || kind === "lava" ? run!.mix : 0,
        (run?.site?.x ?? 0) + (kind === "lava" ? 3 : 0),
      );
      tube.update(ride, land || inDen || (!!kind && !run?.tube), run?.tube);
      const other = run?.otherTube;
      if (other && !land && !inDen) {
        if (!secondTube) {
          secondTube = mapBarrel(
            material,
            depthAt,
            riderScale,
            swellHeight,
            windowSize,
          );
          group.add(secondTube.mesh);
        }
        secondTube.update(ride, false, other);
      } else if (secondTube) secondTube.mesh.visible = false;
      const contact = !land && lift < 0.08 && !ride.recovery;
      travel.set(
        Math.sin(ride.heading),
        Math.cos(ride.heading),
        ride.lean,
        contact ? 0.24 + 0.76 * T.MathUtils.smoothstep(ride.speed, 2.2, 12) : 0,
      );
      if (!land && impact > 0) {
        splash.set(x, z, ride.elapsed, ride.recovery ? 1 : 0.3 + 0.52 * impact);
        splashAxis.set(travel.x, travel.y);
      }
      wake(
        ride.x,
        ride.z,
        ride.elapsed,
        ride.heading,
        lift,
        ride.speed,
        ride.lean,
        land ? 1 : ride.recovery,
        ride.compression,
      );
      if (land || lift > ride.air + 0.1) spray.clear();
      else spray.update(ride, dt, impact);
      return depthAt(x, z);
    },
  };
}

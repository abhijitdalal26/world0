function location(id: string, name: string, tag: string, x: number, z: number) {
  return { id, name, tag, x, z, heading: 0 };
}
export const falls = location(
  "cascade",
  "Veil Falls",
  "Hidden lagoon",
  -370,
  -146,
);
export const sink = location("cenote", "Indigo Eye", "Blue hole", 204, -85);
export const wind = location(
  "rotors",
  "Gale Bank",
  "Offshore turbines",
  270,
  -570,
);
export const pier = location(
  "timber",
  "Driftwood Pier",
  "Old pilings",
  -70,
  -320,
);
export const columns = location(
  "columns",
  "Organ Pipes",
  "Basalt coast",
  -295,
  -406,
);
export const glacier = location(
  "glacier",
  "Aurora Sound",
  "Ice arches",
  -150,
  -600,
);
export const wildCoasts = [falls, sink, wind, pier, columns, glacier];
export function insideCoast(x: number, z: number) {
  return wildCoasts.some(
    (s) => Math.abs(s.x - x) < 13 && z > s.z - 4 && z < s.z + 39,
  );
}
export function iceChannel(x: number, z: number, margin: number) {
  return (
    Math.abs(x - glacier.x) < 7 + margin &&
    z > glacier.z - 2 - margin &&
    z < glacier.z + 27 + margin
  );
}

// The sheltered pool and reef have a quieter surface. Include the gradient
// of the envelope so board pitch agrees with the mesh across its edge.
export function shelter(x: number, z: number) {
  const s = x < 0 ? falls : sink;
  const a = x - s.x,
    b = z - s.z - 18;
  const q = 1 - (a * a) / 196 - (b * b) / 289;
  if (q <= 0) return;
  return {
    amp: 1 - 0.92 * q * q,
    dx: (3.68 * 0.32 * q * a) / 196,
    dz: (3.68 * 0.32 * q * b) / 289,
  };
}
const origin = (s: typeof falls) => `vec2(${s.x}.0,${s.z + 18}.0)`;
export const shelterVertex = `
 vec2 basin=world.xz-(world.x<0.?${origin(falls)}:${origin(sink)});
 float protectedSea=max(0.,1.-dot(basin,basin/vec2(196.,289.)));
 float damp=1.-.92*protectedSea*protectedSea;
 slope=slope*damp+h*3.68*.32*protectedSea*basin/vec2(196.,289.);
 h*=damp;`;

export const shelfColour = `
 vec2 pool=world.xz-${origin(falls)};
 if(abs(pool.x)<13. && abs(pool.y)<17.){
   float still=1.-smoothstep(.18,1.,length(pool/vec2(13.,17.)));
   float lace=1.-smoothstep(.018,.105,abs(.51*grain+.49*ripple-.52));
   vec3 teal=mix(vec3(.012,.34,.32),vec3(.07,.8,.62),.3+.53*grain+.16*lace);
   float churn=length(vec2(pool.x*.31,(pool.y+5.)*.89));
   float splash=(1.-smoothstep(.44,1.53,churn+.36*(ripple-.5)));
   float rings=pow(.5+.5*sin(churn*14.-t*6.+2.*grain),5.)*(1.-smoothstep(1.,2.5,churn));
   c=mix(c,teal*(1.-.8*night),.61*still);
   c=mix(c,vec3(.84,1.,.98)*(1.-.7*night),clamp(splash*(.5+.49*grain)+rings*.34,0.,1.));
 }
 vec2 atoll=world.xz-${origin(sink)};
 if(dot(atoll,atoll)<210.){
   // Project refracted sightlines onto successive shelves. The shallow
   // shelf shifts against the abyss as the camera crosses the rim.
   vec2 rayBottom=normalize(world-cameraPosition).xz*.64;
   vec2 bed=atoll+rayBottom*.52+.14*(vec2(grain,ripple)-.5);
   float r=length(bed),a=atan(bed.y,bed.x+.001);
   float reef=noise(bed*.82);
   float irregular=.54*sin(3.*a+.8)+.3*cos(7.*a)+1.22*(reef-.5)+.44*(noise(bed*2.)-.5);
   float edge=r+irregular;
   float rim=1.-smoothstep(9.,13.5,length(atoll));
   float lace=1.-smoothstep(.01,.072,abs(.55*grain+.45*ripple-.51));
   float sand=smoothstep(.31,.84,reef+.2*(ripple-.5));
   vec3 shallow=mix(vec3(.022,.44,.46),vec3(.54,.93,.74),sand);
   shallow+=vec3(.13,.18,.14)*lace;
   vec3 bedColor=shallow;
   for(int j=0;j<5;j++){
      float layer=float(j);
      vec2 p=bed+rayBottom*(.46*layer);
      float wall=length(p)+irregular+(.5-reef)*.32*layer;
      float hole=1.-smoothstep(6.18-.61*layer,6.52-.61*layer,wall);
      float shaft=noise(p*1.5+layer*.14);
      vec3 rock=mix(vec3(.014,.31,.34),vec3(.001,.008,.049),layer*.25);
      bedColor=mix(bedColor,rock*(.59+.47*grain+.35*shaft),hole);
   }
   // Sand pours through breaks in the reef, thinning into blue shadow.
   float bend=a+.13*sin(r*.84)+.08*(reef-.5);
   float fall=pow(max(0.,cos(bend-1.19)),10.)+.59*pow(max(0.,cos(bend+2.62)),38.);
   float stream=noise(vec2(42.*sin(bend-.75)+.34*r,r*1.33+t*1.5));
   float plume=fall*smoothstep(.95,5.6,r)*(1.-smoothstep(6.15,7.8,edge));
   bedColor=mix(bedColor,vec3(.62,.9,.78),plume*(.19+.75*stream));
   float lightRay=noise(vec2(17.*sin(bend),21.*cos(bend))+.12*t);
   bedColor+=vec3(.006,.048,.088)*lightRay*smoothstep(1.,5.,r)*(1.-smoothstep(5.,7.,r));
   c=mix(c,bedColor*(1.-.84*night),rim*(.97-.22*smoothstep(6.,10.,r)));
 }`;
export const auroraSky = `
 if(north*moon>.01 && dir.y>0.){
   float a=atan(dir.x,dir.z+.0001);
   vec3 glow=vec3(0.);
   for(int i=0;i<2;i++){
     float k=float(i);
     float w=a+k*2.8+drift*.45;
     float band=.145+.083*sin(3.*w)+.037*sin(7.*w+drift)+k*.115;
     float alt=dir.y-band;
     float curtain=smoothstep(-.03,.018,alt)*exp(-max(0.,alt)*(10.-k));
     float threads=.58+.42*cell(vec2(72.*sin(w)+alt*4.,43.*cos(w)-drift));
     vec3 colour=mix(vec3(.053,.81,.53),vec3(.41,.16,.77),smoothstep(.008,.14,alt));
     glow+=colour*curtain*threads;
   }
   sky+=glow*north*moon*(1.-storm)*smoothstep(.0,.065,dir.y);
 }`;

import * as T from "three";

// Sample the same noise tile as the fair-weather sky. The branching paths
// stay fixed in angular space for the duration of a discharge.
export const stormShader = `
  uniform float front, storm, flash, strike, darkness;
  uniform vec2 bearing;
  float fork(float x,float y,float seed,float width){
    float p=cell(vec2(y*33.,seed))-.5;
    float q=cell(vec2(y*116.,seed+4.))-.5;
    float r=cell(vec2(y*397.,seed+9.))-.5;
    float d=abs(x-.059*p-.022*q-.008*r);
    return (1.-smoothstep(0.,width,d))+.22*exp(-110.*d);
  }
  vec3 overcast(vec3 sky,vec3 dir,vec2 uv,float vapor,float drift){
    // A cool low shelf, lit by the horizon through sparse breaks. Offset
    // the base by cloud density to give the bank a ragged, rolling edge.
    vec2 p=uv*1.23+vec2(.7,-.4)*drift;
    float body=cell(p);
    float curl=cell(p*2.24+body*.81+vec2(-drift*.2,0.));
    float density=clamp(.47*body+.23*curl+.6*vapor-.15,0.,1.);
    float shelf=smoothstep(.013,.138,dir.y+.061*(density-.52));
    float thick=mix(.34,1.,shelf)*smoothstep(.17,.69,density);
    vec3 light=mix(vec3(.39,.53,.62),vec3(.51,.33,.29),sunset*.65);
    vec3 bank=mix(light,vec3(.015,.029,.06),thick);
    bank*=mix(1.,.11,moon)*(.82+.35*vapor);
    bank=mix(horizon,bank,smoothstep(.002,.092,dir.y));
    // A low cloud bank crosses from the windward horizon before rain.
    float incoming=dot(dir.xz,vec2(-.6,.8))-.82*dir.y+.22*(curl-.5);
    float wall=front*smoothstep(.97-1.48*front,1.31-1.48*front,incoming);
    float curtain=wall*(1.-smoothstep(.01,.19,dir.y))*smoothstep(.21,.7,body);
    bank=mix(bank,vec3(.24,.37,.43)*(1.-.88*moon),.47*curtain);
    vec3 result=mix(sky,bank,max(storm,.86*wall)*(.8+.2*smoothstep(.12,.35,density)));
    // Keep the horizon matched to the sea as daylight drains from the clouds.
    result*=mix(vec3(1.),vec3(.055,.085,.18),darkness*smoothstep(.002,.11,dir.y)*(1.-.65*moon));
    if(flash>.001){
      float along=dot(dir.xz,bearing);
      float x=dot(dir.xz,vec2(bearing.y,-bearing.x));
      float y=dir.y;
      float glow=max(0.,along)*exp(-6.*length(vec2(x,y-.16)));
      result+=glow*flash*vec3(.53,.68,1.)*(.88-.5*density);
      if(along>.8 && abs(x)<.35 && y>0. && y<.41){
        float width=.0021;
        float seed=mod(strike,113.);
        float path=x+.041*sin(seed*4.35)*sin(y*16.);
        float channel=fork(path,y,seed,width);
        // Diverge from the trunk, keeping the initial contact exact.
        for(int k=0;k<3;k++){
          float n=float(k),origin=.09+.058*n;
          float dy=origin-y;
          float root=.059*(cell(vec2(origin*33.,seed))-.5)
                    +.022*(cell(vec2(origin*116.,seed+4.))-.5)
                    +.008*(cell(vec2(origin*397.,seed+9.))-.5);
          float side=k==1 ? -1. : 1.;
          float limb=path-root-side*dy*(.49+.33*n);
          float detail=cell(vec2(y*120.,seed+n+1.))-.5;
          limb+=detail*.029*smoothstep(0.,.022,dy);
          channel+=.7*(1.-smoothstep(0.,width*.78,abs(limb)))*
            step(0.,dy)*(1.-smoothstep(.03,.088,dy));
        }
        result+=vec3(1.38,1.65,2.)*channel*flash*smoothstep(0.,.027,y)*
          (1.-smoothstep(.17,.37,y));
      }
    }
    return result;
  }
`;

// The sky follows the camera. Wrap streaks in a small volume in world
// space so turns and jumps move the camera through the rain. A single
// instanced draw does all the work, with no particle simulation on the CPU.
export function coastalRain(compact = false) {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute(
    "position",
    new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3),
  );
  g.setIndex([0, 1, 2, 0, 2, 3]);
  // On phones place the same density of drops in a tighter volume.
  // Avoid drawing the distant, nearly transparent streaks.
  const seeds = new Float32Array((compact ? 1600 : 3200) * 4);
  let seed = 7021;
  for (let i = 0; i < seeds.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    seeds[i] = seed / 4294967296;
  }
  g.setAttribute("drop", new T.InstancedBufferAttribute(seeds, 4));
  const material = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 }, amount: { value: 0 }, moon: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
      attribute vec4 drop;
      uniform float clock,amount;
      varying vec2 shape;
      varying float opacity;
      void main(){
        vec3 span=${compact ? "vec3(9.,7.,9.)" : "vec3(12.,8.,12.)"};
        vec3 velocity=vec3(2.3,-6.5,-1.66)*(.81+.39*drop.w);
        vec3 relative=(fract(drop.xyz+(velocity*clock-cameraPosition)/span)-.5)*span;
        vec3 viewVel=mat3(viewMatrix)*velocity;
        vec3 center=mat3(viewMatrix)*relative;
        vec2 motion=viewVel.xy*center.z-center.xy*viewVel.z;
        vec2 lateral=normalize(vec2(-motion.y,motion.x)+.0001);
        vec3 pos=center+viewVel*position.y*(.012+.016*drop.w);
        pos.xy+=lateral*position.x*(.001+.00135*max(0.,-center.z));
        gl_Position=projectionMatrix*vec4(pos,1.);
        shape=position.xy;
        opacity=amount*${compact ? "1.4" : "1."}*(.12+.25*drop.w)*smoothstep(.72,1.7,-center.z)*
          (1.-smoothstep(${compact ? "3.,4.5" : "4.,6."},length(relative)));
      }
    `,
    fragmentShader: `
      uniform float moon;
      varying vec2 shape;
      varying float opacity;
      void main(){
        float alpha=opacity*(1.-abs(shape.x))*(.28+.72*shape.y);
        vec3 color=mix(vec3(.76,.91,1.),vec3(.26,.46,.68),moon);
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
      }
    `,
  });
  const rain = new T.Mesh(g, material);
  rain.name = "Coastal rainfall";
  rain.frustumCulled = false;
  rain.renderOrder = 5;
  rain.visible = false;
  return rain;
}

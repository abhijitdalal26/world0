import * as T from "three";
import { Model } from "./terrain";

export function ocean() {
  const material = new T.ShaderMaterial({
    uniforms: {
      resolution: { value: new T.Vector2(1, 1) },
      glow: { value: 0 },
      warm: { value: 0 },
      time: { value: 0 },
      span: { value: 30 },
    },
    vertexShader: `varying vec3 world; void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
    fragmentShader: `
  varying vec3 world;
  uniform vec2 resolution; uniform float time,span,glow,warm;
  float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
  float noise(vec2 p){
   vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  void main(){
   vec2 p=world.xz;float farView=smoothstep(55.,220.,span);
   float m=.58*noise(.115*p+time*.009)+.25*noise(.28*p)+.17*noise(.55*p-time*.029);
   m=mix(m,.28+.41*noise(.025*p),farView);vec3 c=mix(vec3(.044,.412,.678),vec3(.16,.768,.828),m);
   vec2 uv=p*vec2(2.9,17.);
   float light=noise(uv+vec2(time*.6,noise(p*.85+time*.11)*4.));
   float n=noise(uv*.47+time*.25);
   float sparkle=smoothstep(.77,.88,light*.66+n*.34);
   c+=(1.-farView*.94)*(.039*(light-.5)+.044*(n-.5)+(.14+.18*noise(p*.65))*sparkle);
   c=mix(c, mix(vec3(.23,.28,.53),vec3(1.,.58,.33),m)+.22*sparkle,warm);
   c=mix(c,mix(vec3(.016,.048,.15),vec3(.065,.24,.39),m)+.08*sparkle,glow);
   // A celestial reflection in the far water keeps the horizontal map unobstructed.
   if(glow+warm>.001){
    vec2 screen=gl_FragCoord.xy/resolution;
    vec2 pos=(screen-vec2(.885,.896))*resolution/min(resolution.x,resolution.y);
    float r=length(pos),sky=smoothstep(.67,1.,screen.y);
    c=mix(c,vec3(.035,.059,.175),sky*glow);
    c=mix(c,vec3(1.,.56,.38),sky*warm*.64);
    vec2 star=gl_FragCoord.xy/24.;
    float speck=step(.77,hash(floor(star)))*(1.-smoothstep(.01,.07,length(fract(star)-.5)));
    c+=glow*sky*speck*vec3(.71,.81,1.);
    float disc=1.-smoothstep(.038,.041,r);
    float halo=exp(-16.*r);
    float craters=noise(pos*108.)*.145+noise(pos*272.)*.063;
    vec3 moon=vec3(.99,1.,1.)-craters*vec3(.86,.65,.38);
    c+=halo*(glow*vec3(.48,.59,.81)+warm*vec3(1.,.58,.13));
    c=mix(c,moon,disc*glow);
    c=mix(c,vec3(1.,.93,.61),disc*warm);
    float path=exp(-abs(pos.x+(.5-n)*.032)*36.)*smoothstep(.08,.8,screen.y)*(1.-smoothstep(.825,.85,screen.y));
    c+=path*(.04+smoothstep(.48,.78,light)*.44)*(vec3(.5,.75,1.)*glow+vec3(1.,.72,.25)*warm);
   }
   gl_FragColor=vec4(c,1.);
  }`,
  });
  const plane = new T.Mesh(new T.PlaneGeometry(2500, 2500), material);
  plane.rotation.x = -Math.PI / 2;
  return plane;
}
export function vessel(sail: boolean) {
  const m = new Model(),
    b = m.box.bind(m);
  b(0, 0.11, 0, 1.25, 0.22, 0.42, sail ? "#fff9e9" : "#173b55");
  b(0, 0.235, 0, 1.21, 0.055, 0.434, sail ? "#a87849" : "#f05a37");
  if (sail) {
    b(0, 0.76, 0, 0.028, 1.07, 0.028, "#7f6745");
    m.triangle([0, 1.32, 0], [0, 0.35, 0], [-0.57, 0.35, 0.062], "#fffdef");
    m.triangle([0.04, 1.1, 0], [0.05, 0.35, 0], [0.54, 0.35, -0.05], "#ffbb46");
  } else {
    b(-0.44, 0.422, 0, 0.19, 0.36, 0.38, "#ffffff");
    b(-0.44, 0.54, 0, 0.21, 0.074, 0.39, "#315379");
    b(-0.465, 0.677, 0, 0.06, 0.165, 0.08, "#ff743d");
    for (let j = 0; j < 4; j++)
      for (const k of [-1, 1])
        b(
          -0.21 + j * 0.218,
          0.36,
          k * 0.096,
          0.207,
          j % 2 ? 0.22 : 0.18,
          0.176,
          ["#ed6232", "#ffb52b", "#237ba6", "#46ac94"][j],
        );
  }
  for (const k of [-1, 1])
    m.triangle(
      [-0.2, 0.03, k * 0.17],
      [-1.66, 0.03, k * 0.44],
      [-0.7, 0.03, k * 0.26],
      "#a7ebee",
    );
  return m.mesh();
}

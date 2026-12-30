import * as T from "three";

// Sample the merged mesh in its local space so strata continue across seams
// and the glacial veins move with the arch. No additional texture requests.
export function coastFinish(kind: "stone" | "ice" | "wood") {
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    side: T.DoubleSide,
  });
  mat.customProgramCacheKey = () => "coast-" + kind;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 vCoast;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n vCoast=position;",
      );
    shader.fragmentShader =
      `
 varying vec3 vCoast;
 float fleck(vec2 p){
   vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
   q+=dot(q,q.yzx+33.33);
   return fract((q.x+q.y)*q.z);
 }
 float patina(vec2 p){
   vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
   return mix(mix(fleck(i),fleck(i+vec2(1.,0.)),f.x),
              mix(fleck(i+vec2(0.,1.)),fleck(i+1.),f.x),f.y);
 }
 ` +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
 #include <color_fragment>
 vec2 st=vec2(vCoast.x+.81*vCoast.z,vCoast.y+.09*vCoast.z-.043*vCoast.x);
 float broad=patina(st*1.8);
 float grit=patina(st*8.+broad);
 float fine=mix(patina(st*39.+grit),.5,smoothstep(.15,1.,length(fwidth(st))*39.));
 float wetLine=1.-smoothstep(.05,.72,vCoast.y+.22*(grit-.5));
 ${
   kind === "wood"
     ? `
 float grain=patina(vec2(31.,1.6)*st+grit*.58);
 diffuseColor.rgb*=.46+.68*grain+.39*fine+.19*broad;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.038,.083,.054),wetLine*(.39+.38*grit));
 `
     : kind === "ice"
       ? `
 float seam=abs(fract(st.y*1.55+.67*broad+.12*grit)-.5);
 float frost=smoothstep(2.8,5.8,vCoast.y+broad+.3*grit);
 float vein=(1.-smoothstep(.01,.075,seam))*(1.-smoothstep(.015,.13,length(fwidth(st))));
 diffuseColor.rgb*=.58+.42*broad+.34*grit+.16*fine;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.9,.99,1.),.56*frost+.23*vein);
 `
       : `
 float band=patina(vec2(st.x*1.4,st.y*9.)+broad+.43*grit);
 diffuseColor.rgb*=.27+.45*band+.41*grit+.37*fine+.39*broad;
 diffuseColor.rgb*=mix(vec3(1.),vec3(.42,.65,.69),wetLine);
 `
 }
 `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `
 #include <roughnessmap_fragment>
 roughnessFactor=mix(${kind === "ice" ? ".49" : ".89"},.32,wetLine);
 `,
        );
    if (kind === "ice")
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `
 #include <emissivemap_fragment>
 totalEmissiveRadiance+=vec3(.013,.112,.158)*(.27+.29*grit+.52*vein+.29*frost);
 `,
      );
  };
  return mat;
}

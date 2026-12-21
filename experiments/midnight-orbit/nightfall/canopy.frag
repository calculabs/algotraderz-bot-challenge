precision highp float;
varying vec3 obj,N,P;
varying vec2 material;
uniform mat4 world;
uniform float time,boost;
float band(float d, float rate){return exp(-abs(d)*rate);}
float hash(vec2 p){return fract(sin(dot(p,vec2(43.17,71.63)))*43758.545);}
const vec3 violet=vec3(.48,.095,1.);
const vec3 ice=vec3(.7,.82,1.);

// Project a fine honeycomb from the crown without a polar seam.
float lattice(vec2 p){
  vec2 period=vec2(1.,1.73205);
  vec2 a=mod(p,period)-period*.5;
  vec2 b=mod(p+period*.5,period)-period*.5;
  vec2 g=abs(dot(a,a)<dot(b,b)?a:b);
  float d=.5-max(dot(g,vec2(.5,.866025)),g.x);
  float aa=max(.012,fwidth(d));
  return (1.-smoothstep(.015,.023+aa,d))*(1.-smoothstep(.1,.42,aa));
}
void main(){
  vec3 v=normalize(-P);
  if(material.x>20.){
    float altitude=clamp((obj.y-.018)/.346,0.,1.);
    vec3 n=normalize(mat3(world)*vec3(obj.x,(obj.y-.018)*1.297,obj.z));
    float facing=dot(n,v);
    if(facing<=0.)discard;
    float rim=pow(1.-facing,3.);
    float cells=lattice(obj.xz*25./(1.+altitude));
    float edge=1.15*boost-.055;
    float veil=1.-smoothstep(edge-.07,edge+.025,altitude);
    float wave=band(altitude-edge+.043,42.);
    float sweep=band(altitude-fract(time*.24)*1.35+.15,22.);
    float charge=.043+.11*rim+.073*sweep+.14*band(altitude,10.);
    charge+=cells*(.074+.27*rim+.21*sweep);
    vec3 c=violet*charge+vec3(.68,.44,1.)*(.61*rim+.52*wave+.12*sweep);
    gl_FragColor=vec4(c*veil,1.);
    return;
  }
  // A slight curve to each pane keeps the sky reflection moving across facets.
  vec3 n=normalize(N);
  if(dot(n,v)<=0.)discard;
  vec3 curved=normalize(mat3(world)*vec3(obj.x,obj.y*2.35,obj.z));
  n=normalize(mix(n,curved,.72));
  float rim=pow(1.-max(0.,dot(n,v)),2.4);
  vec3 r=reflect(-v,n);
  float sky=r.y+.32*r.x;
  float streak=band(sky-.65,39.)*(.25+.75*smoothstep(-.1,.8,-r.x));
  float glint=pow(max(0.,dot(r,normalize(vec3(-.63,.71,-.31)))),165.);
  vec2 uv=r.xy*39.;
  float star=step(.984,hash(floor(uv)))*band(length(fract(uv)-.5),12.);
  vec3 c=vec3(.025,.015,.083)+violet*(.06+.15*rim+.22*band(sky+.23,12.));
  c+=ice*(.32*rim+.77*streak+glint*.67+star*.84);
  c+=ice*.32*band(sky-.69,64.)*smoothstep(-.1,.8,-r.x);
  c+=violet*(.13+.23*boost)*band(obj.y-.037,24.);
  gl_FragColor=vec4(c,clamp(.43+.38*rim+.46*streak+.55*glint,.43,.95));
}

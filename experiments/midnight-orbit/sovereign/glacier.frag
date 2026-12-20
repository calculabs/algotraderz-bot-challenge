precision highp float;
varying vec3 N,V,local,edge,surface;
varying float metal;
uniform float time,off,pulse,glint;
uniform vec3 jetTint;
uniform sampler2D grain;

float noise(vec2 p){return texture2D(grain,p/256.).x;}
float frost(vec2 p){
 return .5*noise(p)+.28*noise(p*2.7)+.14*noise(p*7.1)+.08*noise(p*17.);
}
// Voronoi fracture spacing and a stable value for the individual ice facet.
vec2 fractures(vec2 p){
 vec2 cell=floor(p),f=fract(p);
 float a=8.,b=8.,facet=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  vec2 g=vec2(float(x),float(y));
  vec3 seed=texture2D(grain,(cell+g+.5)/256.).xyz;
  vec2 delta=g+.065+.87*seed.xy-f;
  float d=dot(delta,delta);
  b=min(b,max(a,d));
  if(d<a){a=d;facet=seed.z;}
 }
 return vec2(sqrt(b)-sqrt(a),facet);
}
float band(float x,float f){return exp(-abs(x)*f);}
void main(){
 vec3 n=normalize(N);
 if(n.z<0.)n=-n;
 vec3 r=reflect(normalize(V),n);
 float rim=pow(1.-abs(n.z),2.);
 float lit=.5+.5*dot(n,normalize(vec3(-.38,.81,.52)));
 float glare=band(r.y-.3*r.x-.48,14.)+.52*band(r.x-.72,33.)+.48*band(r.y+.29,29.);
 vec3 sky=vec3(.26,.63,1.), pearl=vec3(.82,.94,1.),gold=vec3(1.,.471,.102);
 float peak=min(edge.x,min(edge.y,edge.z));
 float seam=1.-smoothstep(0.,max(.00001,fwidth(peak)*.77),peak);
 vec3 c;
 if(metal< -5.5){
  c=vec3(1.,.56,.225)+vec3(.04,.25,.31)*lit;
 }else if(metal< -4.5){
  // Cut sapphire panels with diagonal gold seams and pins at their junctions.
  vec2 uv=vec2(local.x*1.89,local.z*1.46);
  vec2 grid=vec2(uv.y+uv.x,uv.y-uv.x);
  vec2 cell=fract(grid+.5)-.5;
  vec2 w=max(vec2(.001),fwidth(grid));
  vec2 joint=1.-smoothstep(vec2(.0),.008+.82*w,abs(cell));
  float pins=1.-smoothstep(.016,.035+length(w)*.35,length(cell));
  float facet=noise(floor(grid)+.5);
  float mist=frost(uv*7.);
  vec2 crystal=fractures(uv*1.72);
  // Backlight the ice beneath the curls, fading toward the bow and bridge.
  float span=max(.01,.144*(4.88-local.z));
  float glow=(1.-smoothstep(.86,1.13,abs(local.x)/span))
            *smoothstep(-1.04,.55,local.z)*(1.-smoothstep(2.92,4.46,local.z));
  c=vec3(.009,.026,.086)+vec3(.064,.172,.35)*(.71*facet+.21*mist+.25*abs(cell.x-cell.y));
  c+=glow*vec3(.134,.31,.537)*(.14+.42*mist+.39*crystal.y+.28*facet);
  c+=sky*(.14*seam+.15*rim+.13*glare+(.16+.28*glow)*band(crystal.x,39.));
  c+=vec3(.84,.51,.22)*max(joint.x,joint.y)*(.26+.37*facet)*min(1.,.015/max(w.x,w.y));
  c+=vec3(1.,.76,.43)*pins;
 }else if(metal< -3.5){
  c=vec3(.018,.051,.152)+sky*(.23*lit+.78*rim)+pearl*(.3*glare+.54*seam);
 }else if(metal< -2.5){
  c=vec3(.025,.162,.44)+sky*(.36+.41*glare+.29*lit+.14*rim);
 }else if(metal< -1.5){
  c=mix(sky,pearl,.48+.28*lit+.19*sin(local.z*15.+time*2.));
 }else if(metal<-.5){
  c=vec3(1.,1.,1.);
 }else if(metal<4.5){
  vec3 a=abs(surface);
  vec2 uv=a.y>a.x&&a.y>a.z?local.xz:a.x>a.z?local.zy:local.xy;
  float mist=frost(uv*16.+r.xy*.31);
  vec2 vein=fractures(uv*5.64+.162*mist);
  float grainLight=noise(uv*412.);
  float line=band(vein.x,39.)+.23*band(vein.x,13.);
  float small=band(fractures(uv*11.8+.16*mist).x,58.);
  float fac=.59*mist+.41*vein.y;
  if(metal<1.5){
    float light=.22*lit+.46*fac+.17*rim+.06*grainLight+.12*n.x;
    light*=metal<.5?1.08:.716;
    c=mix(vec3(.015,.05,.165),vec3(.224,.403,.923),smoothstep(.16,.63,light));
    c=mix(c,pearl,smoothstep(.54,.94,light));
    c+=vec3(.571,.788,1.)*(.27*glare+1.19*line+.317*small+.26*rim+.11*seam+.29*pow(mist,3.));
  }else{
    c=vec3(.004,.014,.038)+vec3(.038,.094,.207)*(.56*lit+.63*fac+.52*rim);
    if(metal>2.5){
     c=c*.55+vec3(.01,.046,.094)*fac+gold*(.635*line+.117*small)*(.34+mist);
     c+=sky*.075*seam;
    }else c+=sky*(.135*line+.07*small+.032*seam+.10*rim);
    c+=pearl*(.17*glare+.021*grainLight);
  }
 }else if(metal<5.5){
  c=vec3(1.,.603,.184)+vec3(.13,.218,.26)*(.54+.46*sin(local.z*6.+local.x*15.+time*1.82));
 }else if(metal<6.5){
  c=vec3(.30,.844,1.)*jetTint+vec3(.18,.08,.0)*sin(time*3.+local.z*12.);
 }else if(metal<7.5){
  c=vec3(.005,.011,.027)+vec3(.072,.137,.227)*(.25*lit+.45*rim+.39*glare+.062*seam+.10*noise(local.xz*120.));
 }else{
  float rib=sin(local.y*317.+local.x*63.);
  c=mix(vec3(.019,.095,.273),sky,.81*lit+.074*rib)+pearl*(1.07*rim+.93*band(r.x+.16+.036*rib,7.)+.48*glare);
 }
 c+=pearl*(pulse+.31*band(local.z+.45*local.x-glint,8.));
 gl_FragColor=vec4(mix(c,vec3(.044,.062,.12)+c*.26,off),1.);
}

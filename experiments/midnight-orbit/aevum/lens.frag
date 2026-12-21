precision highp float;
varying vec2 st;
uniform float time,boost;
uniform mat4 world;
const vec3 ice=vec3(.41,.60,1.), sun=vec3(1.,.701,.374);
float band(float x,float s){return exp(-abs(x)/s);}
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
  vec2 i=floor(p),u=fract(p);
  u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
// Follow the flow with a circular noise field so there is no seam at +/- pi.
float plasma(vec2 p){
  mat2 turn=mat2(1.71,1.14,-1.14,1.71);
  float n=.52*noise(p);
  p=turn*p+7.2;
  n+=.28*noise(p);
  p=turn*p+5.8;
  return n+.14*noise(p)+.06*noise(turn*p);
}

vec3 stellarWind(float a,float r,float heat){
  float pulse=.5+.5*sin(time*2.6+.45*sin(time*3.7));
  float height=max(0.,r-1.);
  float reach=.36+heat*(.55+.18*pulse);
  float h=height/reach;
  float angle=a-.19*time+.36*h;
  vec2 radial=vec2(cos(angle),sin(angle));
  vec2 tangent=vec2(-radial.y,radial.x);
  float convection=plasma(radial*(4.7-1.6*h)+.14*time);
  float curl=plasma(radial*(9.+3.*h)+tangent*(3.4*convection)+vec2(.0,-.38*time));
  vec2 stream=radial*22.+tangent*(3.7*curl-2.4*convection)+vec2(-time*.64,time*.33);
  float gas=plasma(stream-radial*(h*7.));
  float thread=band(gas-.49,.075);
  float flare=smoothstep(.25,.82,convection+.36*curl-.26*h);
  float falloff=exp(-h*(3.6-2.4*flare));
  float plume=falloff*(.15+.83*gas+.56*thread)*(.25+.96*flare);
  // Looping prominences appear where the magnetic field folds back on itself.
  float loop=length(vec2((convection-.49)*2.8,h+.13*curl));
  float arcs=band(loop-.58,.042)*smoothstep(.37,.8,gas)*exp(-h*1.4);
  vec3 halo=vec3(.94,.139,.057)*(.30+.10*pulse)*exp(-1.56*h);
  halo+=mix(vec3(1.,.21,.062),vec3(1.,.62,.21),exp(-4.*h))*(plume+arcs);
  halo+=vec3(1.,.76,.39)*band(r-1.04,.095)*(.63+gas);
  return heat*(halo*smoothstep(.91,1.03,r)+vec3(1.,.40,.13)*band(r-1.,.074));
}

void main(){
  // Project the disk into the orbital plane. Bend its far half into two
  // images around the shadow, preserving a thin front transit.
  vec3 axis=normalize(world[1].xyz);
  vec2 up=normalize(axis.xy+vec2(.00001));
  vec2 p=vec2(dot(st,vec2(up.y,-up.x)),dot(st,up))*3.15;
  float r=length(p),a=atan(p.y,p.x);
  float incl=abs(axis.z);
  float skew=.062+.88*incl*incl;
  float d=length(vec2(p.x,p.y/skew));
  float shadow=smoothstep(.98,1.015,r);
  float t=time*.44;
  float orbit=atan(p.y/skew,p.x);
  float stream=noise(vec2(d*18.,sin(orbit-t)*3.+d*3.));
  float grain=noise(vec2(d*55.,cos(orbit-t*1.26)*6.));
  float gas=(.41+.67*pow(stream,2.)+.42*grain*grain);
  float flow=gas*band(d-1.64,.42)*smoothstep(.84,1.2,d);
  flow*=smoothstep(.925,1.065,r);
  float lensed=r-1.-.24*abs(sin(a));
  float swirl=noise(vec2(lensed*46.,sin(a-t)*3.+lensed*2.));
  float arc=band(lensed,.22)*(.15+.46*swirl*swirl)*abs(sin(a));
  float spark=pow(noise(vec2(r*64.,sin(a-t*.6)*80.)),12.);
  vec3 c=(ice*(1.0*band(r-1.,.027)+.36*band(r-1.,.14))+
    vec3(.94)*band(r-1.,.012));
  c+=shadow*(sun*(arc+.29*band(r-1.06,.028))+ice*.07*band(r-1.,.63)+sun*spark*.52);
  c+=mix(sun,vec3(.74,.84,1.),smoothstep(1.8,2.5,d))*flow*(1.36+.41*sin(orbit+1.4));
  c+=ice*band(p.y,.021)*band(max(0.,r-1.),.75)*(.54+.56*boost);
  float heat=smoothstep(.0,1.,boost);
  if(heat>.001){
    c+=stellarWind(a,r,heat);
    c+=heat*vec3(1.,.41,.16)*flow*.55;
  }
  c+=vec3(.008,.01,.024)*(1.-shadow);
  c*=1.-smoothstep(2.57,3.14,r);
  float occultation=1.-shadow*(1.-.72*band(r-1.,.60)-.26*min(flow,1.));
  // Attenuate the lit skyline behind the gas while leaving the rings in front.
  occultation=mix(occultation,1.,heat*.88*exp(-max(0.,r-1.)*1.25));
  gl_FragColor=vec4(c,occultation*(1.-smoothstep(2.73,3.14,r)));
}

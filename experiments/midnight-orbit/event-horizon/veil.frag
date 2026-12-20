varying vec3 pos;
varying vec2 st;
float hash(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
  vec2 i=floor(p),u=fract(p);
  u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),
             mix(hash(i+vec2(0,1)),hash(i+vec2(1)),u.x),u.y);
}
float plasma(vec2 p){
  return .58*noise(p)+.28*noise(p*2.28+4.6)+.14*noise(p*5.1);
}
void main(){
  float t=st.x, h=st.y;
  vec2 p=vec2(t*4.,h*3.-time*1.16)+pos.x*.34;
  float f=plasma(p+vec2(0.,time*.32));
  float turb=plasma(p*vec2(2.53,.79)+2.16*f);
  float flow=plasma(p*vec2(6.,1.38)+vec2(turb*3.,f*3.));
  float ribbon=abs(h-.088-.47*turb+.21*f);
  float fade=smoothstep(.0,.21,t)*(1.-smoothstep(.77,1.,t))*(1.-smoothstep(.23,1.,h));
  float light=.71*exp(-ribbon*9.)+.59*exp(-ribbon*62.);
  light+=1.55*exp(-abs(h-.042-.054*sin(t*6.+time*1.93))*74.);
  light+=.63*exp(-abs(h-.6*f-.18*turb)*24.);
  vec3 hue=sideColor(pos.x);
  vec3 c=mix(hue,vec3(.32,.09,.87),smoothstep(.25,.94,h)*.8);
  c+=vec3(.4,.44,.54)*exp(-ribbon*71.);
  float strength=(.24+light)*(.075+1.14*pow(flow,2.2))*fade;
  gl_FragColor=vec4(c*strength,1.);
}

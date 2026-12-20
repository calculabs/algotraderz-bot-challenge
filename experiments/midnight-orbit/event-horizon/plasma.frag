precision highp float;
varying vec2 st;
varying vec3 tint;
varying float energy,kind,age;
void main(){
  float r=length(st);
  float flare=exp(-6.*r*r);
  if(kind==0.)flare+=2.2*exp(-r*18.)+.42*exp(-abs(st.y)*60.-abs(st.x)*4.);
  if(kind==1.)flare+=1.45*exp(-44.*r*r);
  if(kind==3.||kind==4.)flare+=1.84*exp(-29.*r*r);
  gl_FragColor=vec4(tint*energy*flare*(1.-smoothstep(.76,1.,r)),1.);
}

precision highp float;
uniform vec3 fuel;
uniform float power,time;
varying vec2 st;varying float mode,fade;
void main(){
 float t=st.x,g=st.y;
 vec3 glow;
 if(mode<.5){
  float y=abs(g)*(.99+t*1.4);
  float diamonds=pow(max(0.,.5+.5*cos(t*32.-.61*sin(time*5.))),4.);
  float plume=(1.-smoothstep(.55,1.,t))*exp(-t*2.85);
  glow=(fuel*(.54*exp(-y*y*16.)+.23*exp(-y*y*4.))+vec3(.91,.93,1.)*(1.09+diamonds)*exp(-y*y*136.))*plume*power;
 }else if(mode<1.5){
  float d=dot(st,st);
  glow=(fuel*(.48*exp(-d*12.)+.081*exp(-d*4.)+.41*exp(-350.*st.y*st.y-5.*st.x*st.x))+vec3(1.,.95,1.)*1.08*exp(-d*149.))*power;
 }else glow=fuel*exp(-dot(st,st)*3.)*fade;
 gl_FragColor=vec4(glow*.82,1.);
}

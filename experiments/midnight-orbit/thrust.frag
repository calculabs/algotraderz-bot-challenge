precision highp float;
uniform vec3 fuel;
uniform float power,time;
varying vec2 st;varying float mode,fade;
void main(){
 // A travelling wave fattens the column before it dissipates. Keep the
 // luminous center in the engine's hue even where several ports overlap.
 float t=st.x;
 float wave=.5+.5*cos(t*17.-time*4.4);
 float pulse=wave*wave;
 float density,core;
 if(mode<.5){
  float y=st.y*(1.+1.35*t)/(1.+.24*pulse);
  float tail=(1.-smoothstep(.52,1.,t))*exp(-2.48*t);
  core=exp(-y*y*90.);
  density=power*tail*(.8+.56*pulse)*(1.62*core+.66*exp(-y*y*19.)+.23*exp(-y*y*5.));
 }else if(mode<1.5){
  float d=dot(st,st);
  core=exp(-d*115.);
  density=power*(.91+.09*cos(time*4.4))*(1.47*core+.44*exp(-d*14.)+.10*exp(-d*5.));
 }else{
  core=exp(-dot(st,st)*3.);
  density=core*fade*.6;
 }
 float a=1.-exp(-density);
 vec3 light=mix(fuel,fuel+vec3(.15,.13,.09),core*.84);
 gl_FragColor=vec4(light*a,a*(.68+.32*a));
}

precision highp float;
varying vec2 st;
varying vec3 lamp;
uniform float time,boost;
void main(){
  float r=length(st),e=lamp.x,k=lamp.y;
  vec3 c=k<.5?vec3(1.,.64,.32):vec3(.19,.78,1.);
  float w=.85+.15*sin(time*2.1+lamp.z*62.);
  float flare=exp(-r*5.3)+exp(-r*r*330.)+.19*exp(-abs(st.y)*63.-abs(st.x)*3.);
  gl_FragColor=vec4(c*flare*e*w*(1.-smoothstep(.68,1.,r))*(1.+.64*boost),1.);
}

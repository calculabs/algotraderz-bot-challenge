precision highp float;
varying vec2 st;
varying float energy,kind;
uniform float boost;
void main(){
  float r=length(st);
  float l=(exp(-5.6*r)+.21*exp(-5.*r*r))*(1.+.53*boost);
  if(kind==2.)l=.56*exp(-r*r*5.)+1.21*exp(-r*r*44.);
  vec3 c=vec3(.41,.028,1.)*l*energy;
  gl_FragColor=vec4(c*(1.-smoothstep(.71,1.,r)),1.);
}

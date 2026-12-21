precision highp float;
uniform float time;
vec3 sideColor(float x){
  return mix(vec3(.018,.88,1.), vec3(1.,.045,.398), smoothstep(-.16,.16,x));
}
// The turbines and windscreen stay rigid. The tips and their charged wakes
// follow one moving surface, so the luminous seams stay set in the metal.
vec3 flex(vec3 p){
  float x=abs(p.x), edge=smoothstep(1.54,3.4,x);
  float wave=3.36*p.z-2.5*x+time*2.48;
  float swell=sin(wave+.57*sin(5.*x+time))*edge;
  p.y+=.088*swell+.031*edge*sin(wave*1.92-time);
  p.z-=edge*(.36+.17*swell);
  p.x+=sign(p.x)*edge*(.15+.063*cos(wave));
  return p;
}

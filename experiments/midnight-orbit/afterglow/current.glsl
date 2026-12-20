precision highp float;
uniform float time;

// The same travelling wave carries the surface, its seams and the light spill.
// Pin the bow and both exhaust mouths so the jets stay seated in the liquid.
vec3 current(vec3 p, float clock) {
  float x = sqrt(p.x*p.x+.004);
  float wing = smoothstep(.8,2.37,x);
  float free = (1.-smoothstep(1.55,2.4,p.z))*max(wing,smoothstep(-.99,-.52,p.z));
  float phase = 3.95*p.z - 2.52*x + 3.35*clock;
  float swell = sin(phase+.53*sin(3.*p.x+clock));
  float eddy = sin(6.3*p.x+4.1*p.z+2.73*clock+.64*swell);
  float ripple = sin(9.3*p.z-5.*x+6.4*clock+eddy);
  vec3 offset = vec3(.021*eddy+.008*ripple,
    (.026+.063*wing)*swell + .014*eddy + .011*ripple,
    (.018+.031*wing)*cos(phase));
  return p+free*offset;
}

vec3 current(vec3 p) { return current(p,time); }

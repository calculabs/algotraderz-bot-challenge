// Tilted spiral, with the outer dust lanes crossing behind the fleet.
uniform float victory;
vec3 victorySky(vec2 p){
  vec2 q=p-vec2(.112*min(1.,aspect),.074);
  q=mat2(.954,-.30,.30,.954)*q;
  vec2 plane=q*vec2(1.,3.85);
  float r=length(plane);
  float angle=atan(plane.y,plane.x)+.024*clock;
  float spiral=angle+3.05*log(.094+r);
  vec2 uv=vec2(cos(spiral),sin(spiral))*r;
  float clouds=mist(uv*8.2+17.);
  float detail=mist(plane*34.+clouds*3.);
  float dust=mist(uv*63.+detail*2.);
  float phase=3.*spiral+4.7*clouds+1.2*detail;
  float arm=.5+.5*cos(phase);
  float disk=exp(-r*1.68)*(1.-smoothstep(.17,1.7,r));
  vec3 color=vec3(.008,.013,.048);
  vec2 skyUV=p*vec2(.34,.76)+vec2(.55,.68)+.008*vec2(sin(.07*clock),cos(.08*clock));
  vec3 starfield=texture2D(galaxy,skyUV).rgb;
  color+=starfield.bgr*vec3(.27,.4,.77);
  vec3 outer=mix(vec3(.08,.72,1.4),vec3(.66,.19,1.),smoothstep(-.51,.42,q.x+.36*clouds));
  vec3 inner=mix(vec3(1.65,.63,.23),vec3(.97,.24,.56),smoothstep(.06,.46,r));
  vec3 tint=mix(inner,outer,smoothstep(.18,.65,r+detail*.11));
  float gas=(.12+2.7*arm*arm)*clouds*clouds*(.26+detail*detail*3.8);
  color+=tint*disk*gas*(.62+dust*1.72);
  color+=vec3(1.,.59,.24)*exp(-r*7.)*(.75+.9*clouds);
  color*=1.-.7*smoothstep(.47,.8,detail)*smoothstep(.26,.61,arm);
  color+=vec3(1.,.91,.62)*exp(-length(q)*18.)*1.2;
  color+=vec3(1.,.78,.5)*exp(-abs(q.y)*410.-abs(q.x)*6.);
  // Vertical veils trail the rim, silhouetting the escorts.
  float wave=q.y+.22+.085*sin(5.*q.x+clock*.063)+.036*sin(12.*q.x+.1*clock);
  float rays=noise(vec2(q.x*92.-clock*.72,13.));
  color+=mix(vec3(.06,.96,.83),vec3(.42,.15,.92),smoothstep(-.61,.36,q.x))*
    exp(-abs(wave)*10.)*(.08+.4*rays*rays)*smoothstep(.06,.68,abs(q.x));
  for(int i=0;i<2;i++){
    vec2 cell=p*vec2(145.+float(i)*130.)+float(i)*45.+clock*vec2(.21,-.084);
    float seed=noise(floor(cell)+.5);
    float star=length(fract(cell)-.5);
    color+=vec3(.68,.88,1.)*smoothstep(.96,1.,seed)*exp(-star*12.)*(.6+gas*6.);
  }
  return color;
}
vec3 jumpLight(vec2 p,float t){
  vec2 q=p-vec2(0.,.05);
  float r=length(q);
  float a=atan(q.y,q.x)*124.;
  float seed=noise(vec2(floor(a)+.5,65.5));
  float streak=fract(seed*14.-t*3.+r*(1.4+seed));
  float pulse=sin(3.141593*t);
  vec3 light=mix(vec3(.15,.68,1.),vec3(1.,.57,.25),seed);
  return light*pulse*pulse*(.3*exp(-r*2.)+2.9*pow(streak,5.)*smoothstep(.37,.5,abs(fract(a)-.5))*smoothstep(.035,.38,r))
    +vec3(.88,.82,1.)*exp(-abs(t-.51)*24.)*(.32+1.15*exp(-r*3.));
}

uniform vec3 sunlit,shadow,exhaustTint;
precision highp sampler3D;
uniform sampler3D vapour;
uniform float time,opacity;
uniform vec3 dimensions;
uniform float rate;
varying vec3 coord,local;

void main(){
  vec3 p=local;
  float wake=smoothstep(.06,2.6,-p.z);
  // Roll the cloud tops over the wing, then stretch those eddies in the wake.
  float x=abs(p.x);
  float across=3.7*x+1.6*p.y;
  float current=4.26*p.z-2.32*x+3.8*time;
  float curl=current+.93*sin(across+.84*time)+.33*sin(8.*p.y+current);
  float billow=sin(curl+6.*p.y);
  float trail=2.96*p.z+3.92*time+1.31*p.x;
  vec3 wind=vec3(
    .049*cos(curl)+.057*wake*sin(trail),
    .051*billow+.034*sin(current*1.63+across)+.114*wake*cos(trail),
    .092*cos(curl+5.*p.y)+.039*sin(7.23*p.z+6.1*time+4.*p.x)
  );
  wind.y*=1.-.69*smoothstep(-.98,.99,p.z);
  vec3 uv=coord-wind*(rate/dimensions);
  vec2 mist=texture(vapour,uv).rg;
  if(mist.r<.003)discard;

  float h=p.y-.33*smoothstep(1.5,2.43,x);
  float light=.91*mist.g+.43*h+.107;
  float spray=sin(12.5*p.z+9.1*time+7.*x-5.*p.y+1.48*billow);
  light+=.112*billow+.057*spray;
  vec3 c=mix(vec3(.088,.061,.246),vec3(.419,.189,.544),smoothstep(-.06,.345,light));
  c=mix(c,vec3(.937,.298,.43),smoothstep(.28,.65,light));
  c=mix(c,vec3(1.,.659,.385),smoothstep(.59,.97,light));
  c=mix(c,vec3(1.,.938,.736),smoothstep(.93,1.24,light));
  c+=vec3(.72,.315,.092)*exp(-1.6*length(p-vec3(0.,.1,1.31)));
  c=mix(c,vec3(.56,.3,.8),wake*.72);
  c=mix(tint(c,shadow),tint(c,sunlit),smoothstep(.22,.83,light));
  c=mix(c,tint(c,exhaustTint),wake);
  gl_FragColor=vec4(c,1.-exp(-mist.x*opacity*(1.+.28*spray+.19*billow)));
}

precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec4 color;
uniform mat4 world,viewProjection;
uniform float time,thrust,extension;
varying vec2 st;
varying float energy,kind;
void main(){
  st=uv;kind=color.z;
  vec4 q=world*vec4(position,1.);
  float size=color.x*length(world[0].xyz);
  float age=color.w;
  energy=color.y;
  if(kind==2.){
    q.xyz-=world[2].xyz*(extension*age);
    q.xy+=size*age*vec2(.15*sin(time*3.-age*8.),.14*cos(time*2.-age*7.));
    size*=1.-.48*age;
    energy*=thrust*pow(1.-age,2.)*(1.-.945*smoothstep(.81,1.,abs(normalize(world[2].xyz).z)));
    energy*=.86+.14*sin(32.*age-time*6.);
  }
  if(kind==3.)energy*=.32+.68*pow(.5+.5*cos(3.8*time+position.x),6.);
  q.xy+=size*uv;
  gl_Position=viewProjection*q;
}

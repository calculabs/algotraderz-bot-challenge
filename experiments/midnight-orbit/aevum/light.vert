precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec4 color;
uniform mat4 world,viewProjection;
varying vec2 st;
varying vec3 lamp;
void main(){
  st=uv;
  lamp=color.yzw;
  vec4 center=world*vec4(position,1.);
  center.xy+=color.x*length(world[0].xyz)*uv;
  gl_Position=viewProjection*center;
}

precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
uniform vec3 origin,dimensions;
uniform float rate;
varying vec3 coord,local;
void main(){
  local=position;
  coord=(position*rate+origin+.5)/dimensions;
  gl_Position=worldViewProjection*vec4(position,1.);
}

attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldViewProjection;
varying vec3 pos;
varying vec2 st;
void main(){
  pos=position;
  st=uv;
  float t=uv.x, h=uv.y;
  vec3 p=flex(position);
  float phase=time*2.36-8.21*t-4.*h;
  float spread=.54+.46*sin(t*3.14159);
  p.y+=h*spread*(.68+.14*sin(phase)+.11*cos(phase*1.68+position.x));
  p.z-=h*(1.2+1.39*t);
  p.x+=sign(position.x)*h*(.23+.19*sin(phase*.91));
  gl_Position=worldViewProjection*vec4(p,1.);
}

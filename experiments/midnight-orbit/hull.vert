precision highp float;
attribute vec3 position,normal;
attribute vec2 uv;
uniform mat4 world,worldViewProjection;
uniform vec2 pivot;
uniform float bank;
varying vec3 N,P,obj;
varying float paintId;
void main(){
 vec3 p=position,n=normal;
 if(uv.y>.5){
  float s=sign(p.x),angle=s*(-.14-.69*bank);
  mat2 hinge=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
  vec2 axis=pivot*vec2(s,1.);
  p.xy=hinge*(p.xy-axis)+axis;n.xy=hinge*n.xy;
 }
 obj=p;P=(world*vec4(p,1.)).xyz;N=normalize(mat3(world)*n);
 paintId=uv.x;
 gl_Position=worldViewProjection*vec4(p,1.);
}

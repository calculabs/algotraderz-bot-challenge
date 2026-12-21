precision highp float;
 attribute vec3 position,normal;
 attribute vec2 uv;
 uniform mat4 world,worldViewProjection;
 varying vec3 obj,N,P;
 varying vec2 material;
 void main(){
 obj=position; N=mat3(world)*normal; P=(world*vec4(position,1.)).xyz;material=uv;
 gl_Position=worldViewProjection*vec4(position,1.);
 }

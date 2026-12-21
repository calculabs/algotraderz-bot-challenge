attribute vec3 position,normal;
attribute vec2 uv;
uniform mat4 world,worldViewProjection;
varying vec3 N,P,obj;
varying float id;
void main(){
  obj=position;
  id=uv.x;
  vec3 p=flex(obj);
  vec3 n=normal;
  if(abs(obj.x)>1.54){
    // Cofactor of the wing deformation transports the normals.
    vec3 dx=flex(obj+vec3(.003,0,0))-p;
    vec3 dz=flex(obj+vec3(0,0,.003))-p;
    vec3 dy=vec3(0,.003,0);
    n=normalize(mat3(cross(dy,dz),cross(dz,dx),cross(dx,dy))*normal);
  }
  N=mat3(world)*n;
  P=(world*vec4(p,1.)).xyz;
  gl_Position=worldViewProjection*vec4(p,1.);
}

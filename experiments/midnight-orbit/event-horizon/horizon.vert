attribute vec3 position,normal;
attribute vec2 uv;
uniform mat4 world,worldViewProjection;
varying vec3 N,P,obj;
varying float id,bevel;
void main(){
  obj=position;
  id=uv.x;
  bevel=1.-smoothstep(.25,.7,abs(normal.y));
  vec3 p=flex(obj);
  vec3 n=normal;
  if(id>39.){
    p=crest(obj);
    n=vec3(n.x/1.32,n.y,n.z-.38*n.y);
  }else if(abs(obj.x)>1.54){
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

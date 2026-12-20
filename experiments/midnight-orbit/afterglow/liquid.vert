attribute vec3 position,normal;
attribute vec2 uv;
uniform mat4 world,worldViewProjection;
varying vec3 N,P,obj;
varying float material;
void main(){
  if(uv.x>4.5){
    float seed=uv.x;
    float speed=.52+.27*fract(seed*.47);
    float age=fract(time*speed+seed*.75488);
    float size=(.008+.024*fract(seed*.369))*smoothstep(0.,.13,age)*(1.-smoothstep(.5,1.,age));
    vec3 velocity=vec3(sign(position.x)*(.12+.36*fract(seed*.317)),.24+.47*sin(seed*5.),-1.45-.61*fract(seed*.89));
    vec3 stretch=vec3(1.,1.,1.+.56*sin(age*3.14159));
    vec3 p=current(position,time-age/speed)+velocity*age+normal*size*stretch;
    p.y-=age*age*.23;
    N=mat3(world)*(normal/stretch);
    P=(world*vec4(p,1.)).xyz;
    obj=position;
    material=uv.x;
    gl_Position=worldViewProjection*vec4(p,1.);
    return;
  }
  vec3 p=current(position);
  // Transport the normal with the cofactor of the deformation gradient.
  vec3 dx=current(position+vec3(.003,0.,0.))-p;
  vec3 dy=current(position+vec3(0.,.003,0.))-p;
  vec3 dz=current(position+vec3(0.,0.,.003))-p;
  vec3 n=mat3(cross(dy,dz),cross(dz,dx),cross(dx,dy))*normal;
  N=mat3(world)*normalize(n);
  P=(world*vec4(p,1.)).xyz;
  obj=position;
  material=uv.x;
  gl_Position=worldViewProjection*vec4(p,1.);
}

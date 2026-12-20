#define GRAVITY_LENS
// Project the two gravity wells into the same aspect-correct plane as the stars.
uniform mat4 lensTransform;
vec2 bend(vec2 pos, float side){
  vec4 clip=lensTransform*vec4(side*1.17,.23,-2.78,1.);
  if(clip.w<.1)return vec2(0.);
  vec2 d=pos-.5*vec2(aspect,1.)*clip.xy/clip.w;
  float radius=.43*length(vec3(lensTransform[0].y,lensTransform[1].y,lensTransform[2].y))/clip.w;
  float r2=dot(d,d)/(radius*radius+.00001);
  return (.34*d+.052*side*vec2(d.y,-d.x))*exp(-.24*r2)/(.55+r2);
}
vec2 lens(vec2 pos){
  return pos-bend(pos,1.)-bend(pos,-1.);
}

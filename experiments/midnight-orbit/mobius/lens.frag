#define GRAVITY_LENS
uniform mat4 lensTransform;

vec2 lens(vec2 pos){
  // Trace the sky ray through an ellipsoid inset within the glass.
  vec3 scale=vec3(.455,.305,.31);
  vec3 origin=(lensTransform[3].xyz-vec3(0.,.44,-1.08))*scale;
  vec3 ray=normalize(scale*(mat3(lensTransform)*vec3(pos,-lensTransform[0].w)));
  float along=-dot(ray,origin);
  vec3 closest=origin+ray*along;
  float chord=1.-dot(closest,closest);
  if(chord<=0. || along<0.) return pos;
  float height=closest.y+abs(ray.y)*sqrt(chord);
  float mask=smoothstep(0.,.43,chord)*smoothstep(.0,.32,height);
  vec2 gradient=vec2(dot(closest,scale*lensTransform[0].xyz),
                     dot(closest,scale*lensTransform[1].xyz));
  float caustic=sin(12.*chord+2.4*closest.z-2.6*clock);
  return pos-lensTransform[3].w*mask*(.034+.014*caustic)*gradient;
}

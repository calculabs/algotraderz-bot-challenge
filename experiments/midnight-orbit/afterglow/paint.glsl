precision highp float;
// Zero keeps the original multi-stop sunset. Preserve the light pattern and
// specular peaks as the moving surface or cloud passes through a custom tint.
vec3 tint(vec3 c,vec3 paint){
  if(paint==vec3(0.))return c;
  float value=max(c.r,max(c.g,c.b));
  return mix(c,paint*value,.89-.44*smoothstep(.89,1.6,value));
}

precision highp float;
attribute vec3 position;
attribute vec4 color;
uniform mat4 world,viewProjection;
uniform vec3 lag;
uniform float power,time,speed,exhibit,reachScale;
varying vec2 st; varying float mode,fade;
void main(){
 vec3 center=(world*vec4(position,1.)).xyz;
 vec3 axis=mat3(world)*vec3(0.,0.,-1.);
 float size=length(axis);
 mode=color.z;
 vec2 uv=color.xy;st=uv;
 float t=uv.x;
 fade=1.;
 vec3 side=cross(axis,mix(normalize(-center),vec3(0.,0.,1.),exhibit));
 side=length(side)>.0001?normalize(side):vec3(1.,0.,0.);
 if(mode<.5){
  // Keep the hot core aligned with its nozzle through rapid reversals.
  float reach=mix(2.8+2.5*speed+.5*max(0.,power-.9),1.22,exhibit);
  center+=axis*reach*reachScale*t;
  center+=side*uv.y*(.39+.22*power)*size;
 }else if(mode<1.5){
  center.xy+=uv*size*(.69+power*.48);
 }else{
  float seed=color.w;
  t=fract(seed+time*(1.05+.33*speed+fract(seed*53.)*.59));
  float a=seed*531.;
  center+=axis*t*(1.2+2.31*power+speed*3.)-lag*t*t*.48;
  center.xy+=size*(vec2(cos(a),sin(a))*(.035+.19*t)*fract(seed*31.)+uv*.026);
  fade=(1.-t)*power*.71;
 }
 gl_Position=viewProjection*vec4(center,1.);
}

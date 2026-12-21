precision highp float;
attribute vec3 position;
attribute vec4 color;
attribute vec2 uv;
uniform mat4 world,viewProjection;
uniform vec4 motion,pod;
varying vec2 st;
varying float energy;
#ifdef BUBBLES
varying float current;
WAVE
#else
varying float plume;
#endif
void main(){
 vec3 p=position;
 float a=color.w,k=color.y,r=color.x;
 st=uv;
 #ifdef BUBBLES
 current=0.;
 float t=motion.z;
 float h=fract(a+t*(.221+.082*sin(a*894.)));
 if(color.z<1.5){
  p.z-=h*(4.19+1.33*motion.w);
  p.y+=h*(.37+1.19*k+.24*sin(78.*a+t));
  p.x+=h*1.21*cos(a*477.+t);
  r*=.69+.6*sin(h*3.14159);
  energy=(1.-smoothstep(.79,1.,h))*smoothstep(.0,.17,h)*(.84+.16*motion.w);
 }else if(color.z>3.5){
  // Follow the moving surface for a moment, then break free and pop
  // in the headspace. motion.z is already integrated with boost.
  current=1.;
  h=fract(a+t*(.279+.034*k));
  float theta=a*81.+t*2.36;
  float arc=sin(3.14159*h);
  float drift=h*(1.22+.82*k);
  p.z-=drift;
  p.x+=sign(p.x)*(.205*arc+.09*h+.088*arc*sin(theta));
  float level=wave(p);
  float rise=mix(p.y,.94+.092*k,h)+(.164+.08*sin(theta))*arc;
  float skim=1.-smoothstep(.025,.23,abs(rise-level));
  p.y=mix(rise,level+.012,.72*skim);
  float pop=smoothstep(.91,1.,h);
  r*=(.85+.22*h+.23*skim+.13*motion.w)*(1.+.46*pop);
  energy=smoothstep(.01,.13,h)*(1.-pop)*(.69+.21*k+.11*motion.w)*mix(.55,1.19,smoothstep(.025,.23,p.y-level));
 }else if(color.z>2.5){
  p.x+=sign(p.x)*h*(1.85-.72*h);
  p.y+=h*(2.05*k+.44*sin(t+77.*a));
  p.z-=h*h*3.5;
  energy=motion.w*(1.-smoothstep(.49,1.,h))*smoothstep(.0,.18,h);
 }else{
  float side=abs(p.x)>1.66?sign(p.x)*pod.x:0.;
  float span=sqrt(max(0.,k*k-(p.x-side)*(p.x-side)));
  float end=min(span,side==0.?wave(p)-p.y:.17-motion.x*(p.x-side)-motion.y*(p.z-pod.z));
  p.y+=mix(-span,max(-span,end),h);
  energy=sin(h*3.14159)*.95*step(-span,end);
 }
 #else
 plume=color.z;
 energy=k*(1.+motion.w*.68);
 if(plume>.5){
   float power=motion.w;
   float phase=motion.z*3.4-11.*k;
   float tip=smoothstep(.0,.85,k);
   p.y+=tip*(.16+.08*sin(phase)+.036*sin(phase*1.74));
   p.x+=sign(p.x)*.062*tip*sin(phase*.72);
   r*=smoothstep(.0,.28,power)*(.97+.065*sin(phase));
   energy=power*(1.-smoothstep(.03,.3,k-power*.75))*
     (1.-smoothstep(.1,1.,k))*(.91+.09*cos(phase));
 }
 #endif
 vec4 center=world*vec4(p,1.);
 center.xy+=uv*r*length(world[0].xyz);
 gl_Position=viewProjection*center;
}

precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 world,viewProjection;
uniform vec4 motion,trick;
varying vec2 param;
varying vec3 P;
#if defined(SPRAY) || defined(WAKE)
attribute vec4 color;
varying float brightness;
#ifdef WAKE
varying float exhaust;
#endif
#else
attribute vec3 normal;
varying vec3 N,local;
#endif

#ifdef CLOAK
varying vec3 obj;
varying float material;
#endif
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
vec3 tide(vec3 p,float t,float u) {
 float f=motion.y;
 float h=smoothstep(.15,1.,t);
 u=.5+.5*cos(u*6.283185);
 float swell=sin(t*13.-f*2.5+4.*u)*.051+sin(18.*u-7.*t+f)*.027;
 p.y+=h*(swell+.036*sin(59.*u-24.*t+3.*f)+.071*sin(21.*u-16.*t+4.*f)+.172*motion.z);
 p.z+=h*h*(.12*sin(f*1.6+u*6.)+.052*cos(27.*u+f*1.9)+.31*motion.z);
 p.x+=swell*h*.53;
 return p;
}
float signal(vec3 p) {
 return .09*sin(p.z*13.+motion.y*4.)*motion.z;
}
void main(){
 vec3 p=position;
 param=uv;
 float f=motion.y,heat=motion.z;
 float radius=0.;
 #ifdef SPRAY
 float seed=color.x,t=color.y,u=color.z;
 p=tide(p,t,u);
 float age=fract(seed+f*(.84+.61*color.w));
 float r=fract(seed*519.7);
 float launch=age*(.15+pow(r,1.72)*1.21)*(.86+heat*.49);
 float lip=smoothstep(.62,.96,t);
 p+=launch*vec3(.65*sin(seed*542.3),mix(1.24,.75,lip)*abs(cos(43.*seed))-age*1.26,mix(-.39,1.03,lip));
 radius=(.003+.021*pow(color.w,5.))*(1.-age*.53);
 brightness=(.53+r*.52)*(1.-age*age);
 #elif defined(WAKE)
 // Leave the waveform and navigation lights amber.
 exhaust=color.y<1.5 ? 1. : 0.;
 float k=color.x;
 float size=.12+.16*heat;
 if(color.y>1.5){radius=k; brightness=color.z*(1.+heat); if(color.w>5.)p.y+=signal(p);}
 else if(color.y>.5){
   radius=.74+heat*.61;
   brightness=.55+heat*.8;
 }else{
   p.z-=k*(.69+4.1*heat);
   p.y+=k*heat*(.30*sin(14.*k-2.*f)+.21*sin(41.*k-4.*f)+.09*sin(123.*k-f))*color.z;
   p.x+=color.z*k*heat*.49;
   radius=mix(size,.036,k);
   brightness=(.056+.39*heat)*(1.-k)*(.83+.17*sin(28.*k-f*6.));
 }
 #else
 local=p;
 vec3 n=normal;
 #if defined(RIDER) || defined(CLOAK)
 #ifdef CLOAK
 obj=p*1.74;
 material=0.;
 #endif
 float sway=smoothstep(.25,1.05,p.y);
 p.y+=sway*(.043*sin(motion.x*2.3)-.106*heat);
 p.z+=sway*(.047*sin(motion.x*1.7)+.12*heat);
 p.x+=.055*sway*sin(2.5*motion.x);
 // Lead arm counters the roll independently. The boots and trailing hand stay anchored.
 float reach=smoothstep(.01,.92,position.z)*smoothstep(.84,1.03,position.y);
 p.y+=reach*(.092*sin(motion.x*2.1)+.19*trick.z-.045*heat);
 p.x+=reach*(.08*cos(motion.x*1.38)-.13*trick.y);
 p.z+=sway*.085*trick.z;
 #endif
 #ifdef HULL
 if(uv.y>5.)p.y+=signal(p);
 if(uv.y>=2. && uv.y<3.)p.x+=sign(p.x)*(.018+.056*heat)*motion.w*(1.-smoothstep(2.21,2.72,uv.y));
 #endif
 #ifdef OCEAN
 p=tide(p,uv.x,uv.y);
 #endif
 #endif
 mat2 pitch=turn(.015*sin(1.41*motion.x)-.12*trick.z);
 mat2 bank=turn(trick.x+.035*sin(1.8*motion.x)+.048*heat);
 p.y-=.4;
 p.xy=bank*p.xy;
 p.yz=pitch*p.yz;
 p.y+=.4+.24*trick.y;
 P=(world*vec4(p,1.)).xyz;
 #if defined(SPRAY) || defined(WAKE)
 P.xy+=uv*radius*length(world[0].xyz);
 #else
 n.xy=bank*n.xy;
 n.yz=pitch*n.yz;
 N=mat3(world)*n;
 #endif
 gl_Position=viewProjection*vec4(P,1.);
}

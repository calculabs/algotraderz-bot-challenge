precision highp float;
attribute vec3 position,normal;
attribute vec2 uv;
uniform mat4 world,worldViewProjection;
uniform vec4 motion;
uniform vec4 beads[BEAD_COUNT];
varying vec2 param;
varying vec3 pos,N,P;
varying float wall;
WAVE
void main(){
 param=uv;
 vec3 p=position,n=normal;
 wall=0.;
 #ifdef PILOT
 // The pupil and both highlights close together into a curved eyelid.
 if(uv.x>8.5 && uv.x<10.5){
   float blink=1.-smoothstep(.015,.114,abs(mod(motion.z+1.2,4.38)-2.19));
   param.y=blink;
   float dx=(abs(p.x)-.173)/.078;
   p.y=mix(p.y,2.015-.031*dx*dx+.085*(p.y-2.006),blink);
   if(uv.x>9.5)p.z-=.061*blink;
 }
 #endif
 #ifdef SILK
 float t=mod(uv.x,2.);
 float phase=motion.z*2.82-5.52*t+uv.y*1.26;
 float A=t*t*(.22+.19*motion.w)*(uv.x>=4.?uv.y:1.);
 if(uv.x<2.||uv.x>=4.)p.x+=A*sin(phase);
 else p.y+=.66*A*sin(phase);
 p.z+=A*.29*cos(phase);
 #endif
 #ifdef POOL
 wall=p.y;
 p.y=wave(p);
 #endif
 #ifdef BEADS
 vec4 bead=beads[int(uv.x+.5)];
 p=bead.xyz+bead.w*p;
 #endif
 pos=p;
 N=mat3(world)*n;
 P=(world*vec4(p,1.)).xyz;
 gl_Position=worldViewProjection*vec4(p,1.);
}

precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 world,viewProjection;
uniform vec3 motion;
varying vec2 param;
varying vec3 P;
#ifdef LIGHTS
attribute vec4 color;
varying vec3 tint;
varying float strength;
#else
attribute vec3 normal;
varying vec3 N,local;
uniform float headYaw;
#ifdef COMPANION
uniform vec2 duet;
#else
uniform vec2 expression;
#endif
#endif
void main(){
 vec3 p=vec3(-position.z,position.y,position.x);
 param=uv;
 float time=motion.x, f=motion.y, boost=motion.z;
 #ifdef LIGHTS
 float r=color.x;
 strength=color.y;
 float j=color.z;
 float a=fract(j+f*.31), seed=fract(j*167.23);
 p.x+=a*(4.64+1.9*boost);
 p.y+=.26*sin(a*6.+f*1.22)+.76*(seed-.5);
 p.z+=sin(j*544.)*.67;
 tint=mix(vec3(.29,.96,1.),vec3(1.,.3,.72),seed);
 strength*=(1.-a)*(.88+.84*boost);
 r*=.28+1.82*pow(fract(j*956.41),4.);
 #else
 local=p;
 vec3 n=normal;
 int m=int(uv.x+.5);
 if(m==13){
   // Blend three contours in face space before wrapping them onto the cheek.
   vec2 across=vec2(.625,.781);
   float x=clamp(2.*dot(p.xz+vec2(2.86,0.),across)/dot(across,across),-1.,1.);
   float v=uv.y, arc=max(0.,1.-x*x);
   vec2 smile=vec2(.47*x+.043,-1.016+.126*x*x+.064*x+.018*sin(4.*x)+.069*(v-.5)*pow(arc,.56));
   vec2 mouth=smile;
   #ifndef COMPANION
   vec2 whistle=vec2(.145*x,-1.049+.165*(2.*v-1.)*sqrt(arc));
   float drop=.31+.029*headYaw;
   vec2 grin=vec2(.539*x,-.96+.11*x*x+.024*x-drop*(1.-v)*pow(arc,.9));
   mouth+=(whistle-smile)*expression.x+(grin-smile)*expression.y;
   #endif
   vec2 cheek=(mouth+vec2(0.,.595))/vec2(1.13,1.055);
   float z=.44+1.04*sqrt(1.-dot(cheek,cheek));
   z+=.009+.009*arc*smoothstep(.65,1.,abs(2.*v-1.));
   p=vec3(-2.86+.625*mouth.x-.781*z,mouth.y,.781*mouth.x+.625*z);
   local=vec3(x,v,mouth.y);
 }
 if(m==14||m==9||m==10){
   float h=smoothstep(.5,2.72,p.y);
   float side=sign(.625*(p.x+2.86)+.781*p.z);
   p.x+=h*(.117*sin(time*2.1+side)+boost*.85);
   p.y-=h*h*(.32*boost+.061*cos(2.1*time+side));
   p.z+=h*(.091*sin(time*2.4+side)+side*boost*.24);
 }
 if(m==11||m==12||m==16){
    p.y-=boost*.135;
 }
 // Swivel the whole hood including the stitches and glasses. Keep the
 // undeformed coordinates for the cloth and vinyl patterns.
 if(m==2||(m>=7&&m<=14)||m==16){
   float c=cos(headYaw),s=sin(headYaw);
   mat2 turn=mat2(c,s,-s,c);
   vec2 pivot=vec2(-2.86,0.);
   p.xz=pivot+turn*(p.xz-pivot);
   n.xz=turn*n.xz;
   #ifdef COMPANION
   p.y+=duet.y;
   #endif
 }
 if(m==15){
   float a=uv.y, tail=smoothstep(.45,.91,a);
   p.y+=.085*sin(24.*a-f*3.+p.z)*(.60+.42*boost)+.32*tail*sin(a*16.-f*1.57);
   p.z+=tail*.32*cos(a*11.-f*2.41);
   p.x+=tail*boost*2.72;
 }
 N=mat3(world)*n;
 #endif
 P=(world*vec4(p.z,p.y,-p.x,1.)).xyz;
 #ifdef LIGHTS
 P.xy+=uv*r*length(world[0].xyz);
 #endif
 gl_Position=viewProjection*vec4(P,1.);
}

precision highp float;
varying vec2 st;
varying float energy;
#ifdef BUBBLES
varying float current;
#else
varying float plume;
#endif
void main(){
 float d=length(st);
 #ifdef BUBBLES
 if(d>1.)discard;
 float angle=atan(st.y,st.x);
 vec3 iris=.64+.33*cos(2.*angle+vec3(.2,2.3,4.6)+11.*d+sin(angle*3.));
 float sparkle=exp(-57.*pow(length(st-vec2(-.36,.53)),2.));
 vec3 c=iris*(.24+.66*pow(d,6.)+.41*exp(-17.*abs(d-.85)))+sparkle+vec3(.4,.31,.66)*exp(-33.*pow(length(st-vec2(.32,-.426)),2.));
 if(current>.5){
   float rim=exp(-120.*(d-.85)*(d-.85));
   float sheen=exp(-36.*dot(st-vec2(.28,-.59),st-vec2(.28,-.59)));
   c=vec3(1.,.45,.57)*(.053+(.43-.21*st.y)*rim+.58*sheen)
     +vec3(.8,.87,1.)*(1.77*sparkle+.23*rim*max(0.,st.y))+.12*iris*rim;
 }
 gl_FragColor=vec4(c*energy,1.);
 #else
 if(plume>.5){
   float halo=exp(-5.6*d*d);
   float core=exp(-32.*d*d);
   vec3 fire=vec3(1.,.092,.5)*halo*.096+vec3(1.,.48,.64)*core*.163;
   gl_FragColor=vec4(fire*energy,1.);
   return;
 }
 float spot=exp(-d*5.)+.58*exp(-20.*d*d);
 gl_FragColor=vec4(vec3(1.,.057,.365)*spot*energy,1.);
 #endif
}

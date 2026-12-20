precision highp float;
varying vec2 st;
varying float energy,kind;
void main(){
 float r=length(st);
 float l=exp(-r*5.8)+.12*exp(-r*r*4.);
 if(kind==1.||kind==3.)l+=.35*exp(-abs(st.y)*69.-abs(st.x)*4.)+1.85*exp(-r*16.);
 if(kind==2.)l=.46*exp(-r*r*5.)+1.23*exp(-r*r*44.);
 vec3 c=vec3(1.,.008,.023)*l*energy;
 c+=vec3(.52,.26,.167)*pow(max(0.,l*energy-.49),2.);
 gl_FragColor=vec4(c*(1.-smoothstep(.77,1.,r)),1.);
}

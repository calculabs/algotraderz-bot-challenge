uniform vec3 liquidTint,exhaustTint;
varying vec2 st;
varying float energy,kind,age,exhaust;
void main(){
  float r=length(st);
  vec3 c;
  if(kind>4.5){
    c=vec3(.597,.335,.965)*exp(-r*r*3.7)*smoothstep(0.,.24,age)*(1.-smoothstep(.24,1.,age));
  }else if(kind<.5||kind>3.5){
    float star=exp(-65.*abs(st.y))+.75*exp(-59.*abs(st.x));
    c=vec3(1.,.64,.29)*(exp(-r*r*26.)+star*exp(-r*3.));
  }else if(kind<1.5){
    c=vec3(1.,.436,.145)*(.51*exp(-r*r*5.)+1.64*exp(-r*r*67.));
  }else if(kind>2.5){
    c=vec3(1.,.26,.032)*(.57*exp(-r*r*6.)+.84*exp(-r*r*66.));
  }else{
    c=(vec3(.97,.44,.11)*exp(-r*r*28.)+vec3(.37,.056,.085)*exp(-r*r*6.))*pow(1.-age,1.72);
  }
  c=tint(c,exhaust>.5?exhaustTint:liquidTint);
  gl_FragColor=vec4(c*energy*(1.-smoothstep(.84,1.,r)),1.);
}

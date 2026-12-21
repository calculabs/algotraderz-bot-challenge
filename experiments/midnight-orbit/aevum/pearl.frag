precision highp float;
varying vec3 obj,N,P;
varying vec2 material;
uniform float time,boost,surgeTime;
const vec3 warm=vec3(1.,.711,.397);
float hash(vec2 p) {
  vec3 h=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  h+=dot(h,h.yzx+33.33);
  return fract((h.x+h.y)*h.z);
}
float noise(vec2 p){
  vec2 i=floor(p),u=fract(p);
  u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
float sq(float x){return x*x;}
float sat(float x){return clamp(x,0.,1.);}
float band(float x,float width){return exp(-sq(x/width));}
// A pair of wavefronts splits at the stern. The inner boulevards
// light first, followed by the outer decks and the upper floors.
float districtSurge(){
  float arc=atan(abs(obj.x),-obj.z);
  float delay=.32+.44*arc+.21*(length(obj.xz)-2.45)+.32*obj.y;
  float age=surgeTime-delay;
  float t=mod(age+1.,3.25)-1.;
  return boost*(band(t,.195)+.38*band(t-.24,.39));
}
vec3 windowTint(float district){
  vec3 dusk=mix(vec3(.51,.40,1.),vec3(.34,.63,1.),smoothstep(.0,.53,district));
  vec3 lagoon=mix(dusk,vec3(.21,1.,.82),smoothstep(.53,.81,district));
  return district>.925?vec3(1.,.76,.55):lagoon;
}
const vec3 current=vec3(.22,.88,1.);
vec3 studio(vec3 r) {
  float key=max(0.,dot(r,normalize(vec3(-.87,.49,-.41))));
  float fill=max(0.,dot(r,normalize(vec3(.76,.54,-.49))));
  vec3 h=vec3(1.,.76,.55)*(1.4*pow(key,10.)+2.3*pow(key,80.));
  h+=vec3(.7,.8,1.)*(.67*pow(fill,6.)+2.*pow(fill,95.));
  float y=r.y-.13*r.x;
  h+=vec3(.78,.82,.96)*(.5*band(y-.16,.068)+.54*band(y-.6,.039)+.44*band(y+.37,.06));
  h+=warm*.83*band(y-.024,.015);
  return h;
}
void main(){
  float m=material.x,f=material.y;
  vec3 v=normalize(-P),n=normalize(N);
  if(dot(v,n)<0.)n=-n;
  vec3 r=reflect(-v,n);
  float edge=pow(1.-abs(dot(n,v)),3.);
  float sun=dot(n,normalize(vec3(-.66,.7,.29)));
  vec3 highlight=studio(r);
  vec3 c;
  if(m<.5){
    vec2 p=vec2(abs(obj.x)+.35*obj.z,obj.z*.47+obj.y);
    float w=noise(p*1.55)+.38*noise(3.67*p)+.18*noise(9.2*p);
    float swirl=noise(vec2(6.*w+p.y,p.x*1.9))+.25*noise(19.*p+w*4.);
    float phase=dot(n,v)*8.+swirl*3.+w*5.+obj.y;
    vec3 opal=.5+.5*cos(phase+vec3(.62,2.26,3.78));
    vec3 base=mix(vec3(.21,.249,.352),vec3(.78,.763,.827),sat(.26+.71*sun+.25*r.x));
    c=base+(opal-.5)*(.029+.073*swirl)+highlight*(.24+.35*edge)+warm*.055*swirl;
    c+=.063*noise(p*48.)*opal+.019*noise(223.*p);
    c+=edge*vec3(.13,.13,.14);
    c=.27*c+.73*(1.0-exp(-c*c*1.65));
    c+=vec3(.94,.88,.8)*(.115*band(r.y-.48*swirl-.37,.068)+.08*band(r.y-.48*swirl-.33,.019));
    c+=warm*(.28*pow(sat(-r.x+.07),8.)+.078*pow(swirl,5.));
    c+=vec3(.09,.25,.34)*boost*(pow(max(0.,f),5.)+.41*band(fract(length(obj.xz)*.13+time*.42)-.54,.112));
  } else if(m<3.5){
    vec3 tint=m<1.5?vec3(1.,.74,.43):m<2.5?vec3(.62,.48,.42):vec3(.18,.23,.32);
    c=tint*(.115+.17*sun+.39*edge+highlight)+.019;
    if(m<1.5)c+=warm*(.24+.37*edge);
    if(m>2.5)c*=.66;
  } else if(m<4.5){
    vec2 p=vec2(obj.x+obj.z*.53,obj.y+.19*obj.z-.084*obj.x)*vec2(46.,58.);
    vec2 block=floor(p*.165);
    float k=hash(floor(p));
    float win=step(.35,k)*step(.26,hash(block))*step(.21,fract(p.x))*step(.46,fract(p.y));
    float terrace=band(fract(f*4.)-.22,.054);
    float pulse=districtSurge();
    vec3 lamp=windowTint(hash(block+1.));
    c=vec3(.019,.023,.064)+.05*highlight+lamp*
       (.087*noise(p*.24)+win*(.31+.94*pow(k,5.))+.19*terrace);
    c+=current*(.19*boost+pulse)*(.09+.81*win+.64*terrace+.12*k);
  } else if(m<5.5){
    // Bronze mullions divide smoked glass into illuminated floors.
    float block=floor(f*.5);
    float level=(f-2.*block)*(30.+mod(block*7.,11.));
    float column=(obj.x+.71*obj.z)*67.;
    float k=hash(vec2(floor(column),floor(level)));
    float glass=smoothstep(.12,.23,fract(level))*(1.-smoothstep(.64,.78,fract(level)));
    float windows=glass*(.25+.75*step(.23,fract(column)));
    vec3 metal=mix(vec3(.21,.38,.39),vec3(.56,.36,.20),mod(block,3.)*.5);
    c=vec3(.049,.044,.051)+metal*(.24+.22*sun+.45*edge+.71*highlight);
    vec3 lamp=windowTint((block+.5)/8.);
    float pulse=districtSurge();
    float ledge=band(fract(level*.25)-.03,.047);
    c+=lamp*windows*(.105+1.24*k*k)+vec3(.017,.033,.079)*glass;
    c+=lamp*.21*ledge;
    c+=current*(.2*boost+pulse)*(.084+windows*(.66+.71*k)+.5*ledge);
  } else if(m<6.5){
    // Recessed lift shafts, with moving cars between the promenade levels.
    float travel=fract(.24*time+abs(obj.x)*.43);
    float car=band(obj.y+.94-1.52*travel,.045);
    float rail=band(abs(f-.5)-.39,.065);
    c=vec3(.075,.22,.23)*(.68+boost)+warm*(.57*rail+.18*highlight);
    c+=current*districtSurge()*(.31+.74*rail);
    c+=vec3(.57,.92,.87)*car*(.69+.58*boost);
  } else if(m<7.5){
    c=mix(vec3(1.45,.99,.59),vec3(.33,1.05,1.44),step(.52,f))*(1.+boost);
  } else {
    c=vec3(.48,.285,.136)+vec3(.98,.78,.48)*(.24*sun+.35*edge+.74*highlight);
  }
  gl_FragColor=vec4(c,1.);
}

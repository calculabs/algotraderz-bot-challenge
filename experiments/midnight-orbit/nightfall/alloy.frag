precision highp float;
varying vec3 obj,N,P;
varying vec2 material;
uniform float time, boost, bay, power;
float sat(float x){return clamp(x,0.,1.);}
float band(float x,float k){return exp(-abs(x)*k);}
float hash(vec2 p){
 vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
const vec3 uvLight=vec3(.49,.038,1.);
const vec3 ice=vec3(.71,.82,1.);
void main(){
  vec3 n=normalize(N), v=normalize(-P);
  if(dot(n,v)<0.)n=-n;
  float id=floor(material.x+.5);
  float w=material.x-id;
  vec2 slope=vec2(dFdx(w),dFdy(w));
  float g=length(slope);
  float edge=g>.00001 ? exp(-abs(w)*1.35/g) : 0.;
  n=normalize(n-vec3(slope,0.)*(.21*edge/max(g,.00001)));
  vec3 r=reflect(-v,n);
  vec3 p=vec3(abs(obj.x),obj.yz);
  vec2 q=p.xz+vec2(.419,.742)*p.y;
  float grain=hash(floor(q*341.));
  float scratch=hash(floor(q*vec2(34.,519.)));
  float patina=hash(floor(q*74.));
  float sun=sat(dot(n,normalize(vec3(-.53,.77,.22))));
  float rim=pow(1.-sat(dot(n,v)),3.);
  float shine=pow(sat(dot(r,normalize(vec3(-.61,.744,-.28)))),23.);
  vec3 env=ice*(shine*.86+.53*band(r.y+.28*r.x-.66,11.)+.61*band(r.x-.17*r.y+.63,28.)*sat(-r.z));
  env+=vec3(.48,.35,.79)*band(r.y+.24,15.);
  env+=vec3(.81,.86,1.)*band(r.y+.41*r.x-.83,32.)*sat(-r.z);
  float brushed=.913+.097*grain+.06*scratch;
  float panel=.74+.49*material.y;
  vec3 c=vec3(.021,.017,.034)+vec3(.066,.071,.097)*sun+vec3(.117,.129,.175)*rim;
  float glint=pow(sat(dot(n,normalize(vec3(-.46,.859,.23)))),28.);
  float sideGlow=band(obj.x+1.8,1.)*band(p.z-2.4,.64);
  c+=ice*glint*(.094+sideGlow*.492);
  c+=ice*pow(sat(dot(r,normalize(vec3(-.585,.676,-.447)))),63.)*.42;
  c=(c+env*(.21+.36*rim))*panel;
  if(id==1.) c=c*1.18+ice*.014;
  if(id==2.) c*=.26;
  if(id==3.) c+=env*.47+ice*(.032+.11*sun);
  if(id==9.) c*=.17+.42*smoothstep(.25,.36,length(fract(q*53.)-.5));
  c*=brushed;
  // Fine discontinuous silver wear along the leading bevels.
  c+=edge*(ice*(.05+.26*pow(patina,4.)+.17*sun)+env*.45)*brushed;
  c+=ice*step(.967,scratch)*pow(grain,3.)*.07;
  if(id<4.){
    float stress=hash(floor(q*87.));
    float scrape=smoothstep(.68,1.,stress)*smoothstep(.33,.51,scratch);
    c+=ice*(.09+scrape*.59)*edge*(sun+rim);
    float joint=band(fract(q.x*1.481+.22*abs(fract(q.y*2.)-.5)+.041)-.51,135.);
    c*=1.-.51*joint*step(.36,hash(floor(q*1.52)));
  }
  // Cold starlight catches the forward shoulders and the rims of the bay.
  float key=band(p.x-1.73+.39*(p.z-2.3),4.)*band(p.z-2.31,.83);
  float flank=sat(-obj.x*.7);
  c+=ice*key*(.41*flank+.12)*sun*sun*(.59+.34*grain+edge);
  float highlight=band(p.y-.41,7.)*band(p.z-1.48,1.12);
  c+=vec3(.177,.16,.216)*highlight*band(p.x-.79,5.)*sun;
  float trench=1.-smoothstep(.75,1.23,p.x);
  float shadow=trench*band(p.z+.9,.68)+band(p.z+2.,2.)*band(p.y-.56,7.);
  c*=1.-.54*sat(shadow);
  float belt=band(p.y+.14,6.)*(band(p.x-3.07,4.)+band(p.x-3.39,5.));
  c+=uvLight*(.18+.17*boost)*belt;
  c+=uvLight*.17*band(p.y-.895,18.)*band(p.z+1.43,2.1);
  c+=uvLight*.34*trench*band(p.y-.46,9.)*band(p.z+.92,2.);
  float chase=pow(.5+.5*cos(p.z*6.-time*(6.+boost*5.)),4.);
  float lights=.66+.74*bay+.61*boost;
  if(p.z>.1 && p.x<.9 && p.y<.26){
    float shineDeck=band(p.y+.21,62.);
    float spill=band(p.x-.485,14.)+band(p.x,6.)*band(p.z-2.7,1.8);
    c+=uvLight*lights*(.16+.47*chase)*spill*shineDeck;
    c+=ice*.62*band(p.x-.61,19.)*pow(.5+.5*cos((p.z-2.21)*10.57),6.)*shineDeck;
  }
  c+=uvLight*.32*band(p.z+4.1,10.)*band(p.x-1.17,2.)*(power+.4);
  if(p.y<-.07 && p.z>3.8)c+=uvLight*.36*band(p.z-4.3,9.);
  // Violet spill follows the door line and brightens when the bay opens.
  c+=uvLight*band(p.y+.18,9.)*band(p.x-.72,6.)*band(p.z-2.1,1.5)*(.074+.22*bay);
  if(id==6.)c=vec3(.72,.28,1.29)*(.824+boost*.44+.07*sin(3.*time))+ice*.33*band(fract((p.y+.14)/.084+.5)-.5,6.);
  if(id==7.)c=vec3(.716,.24,1.48)*lights*(.56+chase*1.16);
  // Recessed emitters. The finish channel carries vent width or window center.
  // Let the core fall off into the corners and through fine cooling fins.
  if(id==8. || id==16. || id==18. || id==19.){
    bool aft=id==8.;
    bool deckVent=id==18.;
    float x=aft ? p.x-1.17 : p.z-(p.z<-.8 ? -1.96 : .218);
    float y=aft ? (p.y+.057)/.13 : (p.y+.14)/.086;
    if(deckVent){
      x=p.x-.501;
      y=(p.z+(p.z< -1. ? 1.25 : .75))/.094;
    }
    float u;
    if(id==19.){
      x=obj.x-material.y;
      y=(p.y-.894)/.078;
      u=x/.067;
    }else{
      u=2.*x/(deckVent ? .65 : material.y);
    }
    float row=floor(y+.5);
    float heat=exp(-1.88*u*u-.21*row*row);
    float slit=band(y-row,5.);
    float fins=smoothstep(.27,.47,abs(fract(x*24.)-.5))*(1.-smoothstep(.2,.65,fwidth(x)*24.));
    float intensity=(aft ? .89+.21*power : .9)+boost*.46;
    if(id==19.)intensity*=.79+.13*cos(p.x*14.);
    vec3 plasma=uvLight*(.18+.92*heat+slit*.49)+ice*.64*slit*heat;
    c=plasma*(1.-.51*fins)*intensity*(.38+.62*sqrt(heat));
  }
  if(id==17.){
    float depth=p.z< -3.8 ? (p.z+4.095)/.136 : ((p.z<-.8 ? 3.277 : 3.152)-p.x)/.077;
    if(p.y>.7){
      // Distance along the front or angled face of the bridge reveal.
      float scale=max((p.z+2.2)/.94, (.61*p.x+.78*(p.z+2.2))/1.1297);
      depth=(.951-scale)/.032;
    }
    c=c*.46+uvLight*(.12+.72*sat(depth)*sat(depth))*(.81+.39*boost)*brushed;
  }
  // Recessed drive track, visible through the moving collar's teeth.
  if(id==20.){
    float arc=atan(obj.z,obj.x);
    float radius=length(obj.xz);
    float ring=radius>.41 ? .32+.23*cos(arc*8.) : band(radius-.367,38.);
    c=uvLight*(.24+ring*1.2)*(.79+.21*cos(arc*4.))*(.82+.61*boost)+ice*ring*.19;
  }
  if(id==21.){
    vec2 chart=obj.xz-vec2(0.,.026);
    float d=length(chart);
    float a=atan(chart.y,chart.x);
    float tick=smoothstep(.57,.92,cos(32.*a));
    float sweep=pow(.5+.5*cos(a-time*1.3),26.);
    float dial=band(d-.079,330.)+.67*band(d-.044,350.)+tick*band(d-.094,180.);
    c=uvLight*(.12+dial*1.43+.68*sweep)+ice*(.36*dial+band(d,94.)+band(d-.061,260.)*sweep);
  }
  if(id==12.)c=ice*(.62+lights*.62);
  if(id==15.)c=vec3(.72,.28,1.29)*(.56+.19*boost);
  if(id<4.){
    float chip=pow(hash(floor(q*104.)),6.)*step(.68,patina);
    c+=ice*chip*(.36*edge+.071)*sun;
    c+=ice*band(p.z-3.86,15.)*band(p.x-1.38,8.)*sun*(.38+.51*edge);
  }
  gl_FragColor=vec4(c,1.);
}

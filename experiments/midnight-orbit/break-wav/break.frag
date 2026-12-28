precision highp float;
varying vec2 param;
varying vec3 P;
uniform vec4 motion,trick;
#if defined(SPRAY) || defined(WAKE)
varying float brightness;
#ifdef WAKE
varying float aquaGlow, ripple;
#endif
#else
varying vec3 N,local;
#endif

float sat(float a){return clamp(a,0.,1.);}
float sq(float a){return a*a;}
float beam(float a,float width){return exp(-sq(a/width));}
float hash(vec2 a){
 vec3 p=fract(a.xyx*.1031);
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
float noise(vec2 p){
 vec2 i=floor(p),w=fract(p);
 w=w*w*(3.-2.*w);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),w.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),w.x),w.y);
}
float sea(vec2 p){
 return .49*noise(p)+.27*noise(p*2.19+7.2)+.15*noise(p*4.63)+.09*noise(p*9.23);
}
vec3 studio(vec3 r){
 float mainLight=sat(dot(r,normalize(vec3(-.66,.68,.32))));
 float back=sat(dot(r,normalize(vec3(.43,.78,-.52))));
 vec3 c=vec3(1.,.95,.87)*(.66*pow(mainLight,10.)+2.1*pow(mainLight,84.));
 c+=vec3(.59,.91,1.)*(.55*pow(back,10.)+1.3*pow(back,89.));
 c+=vec3(.79,.9,1.)*(.54*beam(r.y-.54+.25*r.x,.052)+.38*beam(r.y-.12-.19*r.x,.014));
 c+=vec3(1.,.55,.23)*(.44*beam(r.y+.22+.31*r.x,.055)+.36*beam(r.y+.52,.23));
 c+=vec3(.32,.85,1.)*.68*beam(r.y+.76,.06);
 return c;
}
// The wave, speaker diaphragms and nozzles share the same depths and bright crests.
vec3 seawater(float value,float bias,float ridges,float edge){
 vec3 c=mix(vec3(.004,.066,.111),vec3(.021,.61,.522),smoothstep(.28,.78,value+bias));
 return c+vec3(.17,.76,.68)*(.39*beam(value-.63,.036)+.23*beam(ridges-.51,.021)+.29*edge);
}
void main(){
 float heat=motion.z;
 #ifdef SPRAY
 float d=length(param);
 gl_FragColor=vec4(mix(vec3(1.),vec3(.5,.94,1.),d),brightness*(1.-smoothstep(.3,1.,d)));
 #elif defined(WAKE)
 float d=length(param);
 if(ripple>.5){
   float ring=d-.79;
   float width=max(.013,.72*fwidth(d));
   float crest=.3*beam(ring,width)+.085*beam(ring,.095);
   float shimmer=.75+.25*sin(atan(param.y,param.x)*3.+motion.x*3.);
   gl_FragColor=vec4(.23,.98,.91,brightness*crest*shimmer);
   return;
 }
 vec3 fire=mix(vec3(1.,.87,.39),vec3(1.,.24,.025),sat(4.*d));
 vec3 mist=mix(vec3(.46,1.,.92),vec3(.012,.68,.62),sat(4.*d));
 vec3 glow=mix(fire,mist,aquaGlow);
 gl_FragColor=vec4(glow,brightness*(.89*beam(d,.25)+.28*beam(d,.53)));
 #else
 vec3 V=normalize(-P),n=normalize(N);
 if(dot(n,V)<0.)n=-n;
 float edge=pow(1.-sat(dot(n,V)),3.);
 vec3 r=reflect(-V,n);
 vec3 light=studio(r);
 float key=sat(dot(n,normalize(vec3(-.46,.79,.45))));
 float fill=sat(dot(n,normalize(vec3(.76,.41,-.75))));
 float t=motion.y;
 #if defined(RIDER) || defined(CLOAK)
 // Water races up from the boots. Keep the reflections in board space so
 // the crossing wave reads continuously over seams, gloves and helmet.
 float rise=trick.w;
 vec2 st=vec2(local.z+.46*local.x,local.y+.28*local.x)*vec2(3.1,6.4);
 st+=vec2(.92*t,-.94*t);
 float drift=sea(.57*st);
 st.y+=1.88*drift+.37*sin(2.3*st.x-.46*t);
 float ridges=sea(st*vec2(1.36,2.74)+1.77*drift);
 float fine=sea(st*vec2(3.46,6.25)+2.1*ridges);
 float value=.29*drift+.49*ridges+.22*fine;
 vec3 water=seawater(value,.016,ridges,edge);
 vec3 ice=vec3(.58,1.,.96);
 float line=2.72*heat+3.25*rise-.52-local.y+.52*(drift-.5)+.18*(ridges-.5);
 float wet=smoothstep(-.14,.19,line);
 vec3 c;
 #ifdef CLOAK
 vec3 ripple=vec3(sin(11.*local.z+4.*drift+t),cos(8.*local.x+5.*ridges),sin(st.y+st.x));
 vec3 reflection=reflect(-V,normalize(n+.073*ripple));
 float gleam=reflection.y+.095*sin(3.*reflection.x+1.7*reflection.z);
 c=vec3(.018,.023,.052)+vec3(.015,.07,.088)*smoothstep(.2,1.,gleam);
 c+=vec3(.07,.72,.69)*(.5*beam(gleam+.1,.05)+.38*beam(gleam-.54+.2*reflection.x,.043));
 c+=ice*(.72*beam(gleam+.103,.012)+.32*edge);
 c+=light*vec3(.12,.22,.22);
 water*=.47+.58*key+.24*fill;
 water+=light*ice*(.24+.49*fine+edge);
 water+=ice*(.22*edge+.54*smoothstep(.61,.82,fine+.11*ridges));
 c=mix(c,water,wet);
 c+=ice*.54*beam(line,.062);
 #else
 float m=param.x;
 c=vec3(.017,.032,.05)+light*ice*.23;
 if(m<2.5||m>8.5){
   c=mix(water,ice,m<2.5?.43:.22)+light*ice*.52;
 }
 if(m>9.5){
   float horizon=r.y+.13*r.x+.034*sin(5.*r.x+t);
   c=mix(vec3(.002,.039,.077),vec3(.035,.83,.75),smoothstep(-.56,.41,horizon));
   c+=light*ice*smoothstep(-.47,.18,r.y)+ice*(.84*beam(horizon-.04,.026)+.29*edge);
   c+=water*(.12+.31*wet);
 }
 #endif
 gl_FragColor=vec4(c,1.);
 #elif defined(OCEAN)
 float a=param.x,theta=param.y*6.2831853;
 float outside=sin(theta);
 vec2 st=vec2(a*9.-1.53*t,cos(theta)*6.3+outside*1.45);
 float drift=sea(st*.64+vec2(.42*t,-.17*t));
 st.y+=1.42*drift+.34*sin(st.x*1.26+.55*t);
 float deep=sea(st);
 float ridges=sea(st*vec2(1.9,4.8)+1.97*deep);
 float fine=sea(st*vec2(6.,16.)+3.2*ridges);
 float chop=noise(st*vec2(8.,18.)+2.7*deep)+.54*noise(st*vec2(18.,61.)+2.*ridges);
 float thickness=smoothstep(.2,.73,abs(outside))*(1.-smoothstep(.56,1.,a));
 float value=.36*deep+.42*ridges+.22*fine;
 float whitecap=.235*smoothstep(.78,1.,a)+.355*smoothstep(.34,1.,outside)*smoothstep(.25,.67,a)+.071*sin(18.*theta+13.*a);
 whitecap+=.078*beam(outside-.09,.18)*smoothstep(.35,.83,a);
 whitecap+=.088*smoothstep(.46,.83,a)*chop;
 float froth=smoothstep(.835,1.11,whitecap+value+.19*chop);
 if(a>.84 && a>.936+.183*(chop-.77)+.20*(deep-.5))discard;
 vec3 c=seawater(value,-.11*thickness+.098*drift,ridges,edge);
 c*=.57+.47*key+.25*heat+.23*smoothstep(.5,.87,a);
 c+=light*(.37+.47*fine+edge)*smoothstep(.34,.76,ridges);
 c+=vec3(.19,.65,.77)*.32*(1.-thickness)*edge;
 c=mix(c,vec3(.85,.97,1.),sat(froth*(.55+.45*fine)));
 gl_FragColor=vec4(c,sat(.46+.24*edge+.36*froth+.25*value+.22*thickness));
 #else
 float m=param.x;
 vec3 base=vec3(.064,.087,.114);
 float gloss=.37;
 if(m<.5){
   vec2 tile=vec2(local.z+local.y,local.z-local.y)*181.;
   base*=.79+.24*sin(tile.x)*sin(tile.y);
 }else if(m<1.5){base=vec3(.995,.914,.79);gloss=.41;}
 else if(m<2.5){base=vec3(.55,.259,.11);gloss=.92;}
 else if(m<3.5){base=vec3(1.,.59,.086);gloss=.27;}
 else if(m<4.5){
   float w=sea(local.xz*vec2(2.1,3.)+local.y*3.+vec2(t*.35,0.));
   base=mix(vec3(.01,.165,.21),vec3(.12,.57,.46),smoothstep(.31,.67,w));
   base+=vec3(.33,.46,.39)*beam(w-.553,.029);
   gloss=.65;
 }else if(m<5.5){base=vec3(.034,.031,.049);gloss=.13;}
 else if(m<6.5){base=vec3(.22,.226,.24);gloss=.71;}

 vec3 c=base*(.35+.69*key+.43*fill+.085*n.y);
 c+=light*gloss*(m>1.5&&m<2.5?vec3(1.,.73,.39):vec3(1.));
 c+=edge*(.22+.42*gloss)*mix(vec3(.19,.52,.68),vec3(1.,.85,.63),sat(n.y));

 if(m>2.5&&m<3.5)c=vec3(1.,.535,.105)+vec3(.4,.33,.4)*(.9*heat+.23*motion.w);
 #ifdef HULL
 if(m>2.5 && m<3.5) c=mix(c,vec3(.32,1.,.94),smoothstep(4.42,4.55,local.z));
 if(param.y>=2. && param.y<4.){
   bool nozzle=param.y>=3.;
   float radius=fract(param.y);
   // Send concentric ripples through the water with each bass pulse.
   vec2 q=(nozzle ? local.xy : local.zy)*vec2(4.2,3.3)+vec2(.34*t,-.26*t);
   float drift=sea(q);
   float swell=sin(31.*radius-5.*t+3.*drift);
   q.y+=1.35*drift+.12*swell;
   float ridges=sea(q*vec2(1.8,4.4)+1.9*drift);
   float value=.38*drift+.62*ridges+.045*swell;
   float pulse=.21*motion.w+.36*heat;
   vec3 water=seawater(value,.017,ridges,edge);
   vec3 crest=vec3(.52,.98,.94);
   if(m>2.5 && m<3.5){
     c=mix(water,crest,.32+.28*ridges+.27*pulse);
   }else if(m>4.5 && m<5.5){
     c+=water*(.16+.45*beam(radius-.75,.061))*(1.+pulse);
   }else{
     c=water*(.74+.31*key+.17*fill+pulse);
     c+=light*vec3(.46,.86,.92)*(.33+.57*ridges+edge);
     c+=crest*(.06+pulse)*beam(swell-.95,.19)*smoothstep(.34,.74,ridges);
   }
 }
 if(m>10.5){
   // Light refracts along the grain of the board, shifting with the swell.
   vec2 q=local.xz*vec2(6.,1.36)+vec2(0.,.27*t);
   float current=sea(q*.64);
   q.x+=2.36*current+.57*sin(q.y*1.71+current+t*.26);
   float grain=sea(q*vec2(1.7,1.)+current*1.7);
   float vein=sea(q*vec2(3.2,1.25)+grain*2.);
   float depth=.49*grain+.33*current+.18*vein;
   c=mix(vec3(.004,.081,.116),vec3(.012,.565,.513),smoothstep(.24,.77,depth));
   c+=vec3(.25,.72,.61)*(.34*beam(depth-.568,.022)+.15*beam(vein-.43,.033));
   c+=vec3(.42,.89,1.)*(.17*edge+.22*key*grain);
   c+=light*.24;
 }
 if(local.y>.05 && (m<6.9 || m>10.5)){
   vec2 feet=local.xz-vec2(.135,-.51);
   vec2 front=local.xz-vec2(.18,.87);
   float shadow=beam(length(feet),.198)+beam(length(front),.196);
   c*=1.-.94*sat(shadow)*(1.-smoothstep(0.,.12,trick.w));
 }
 #endif
 gl_FragColor=vec4(c,1.);
 #endif
 #endif
}

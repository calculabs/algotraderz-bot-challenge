precision highp float;
varying vec3 pos,N,P;
varying vec2 param;
varying float wall;
uniform vec4 motion,pod;

uniform mat4 world;
WAVE
float sat(float x){return clamp(x,0.,1.);}
float sq(float v){return v*v;}
float band(float v,float w){return exp(-sq(v/w));}
float hash(vec3 p){
 p=fract(p*.1031);
 p+=dot(p,p.yzx+31.32);
 return fract((p.x+p.y)*p.z);
}
float noise(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 vec3 a=vec3(1.,0.,0.);
 return mix(mix(mix(hash(i),hash(i+a),f.x),mix(hash(i+a.yxz),hash(i+a.xzy+a.yxz),f.x),f.y),
 mix(mix(hash(i+a.yzx),hash(i+a.xzy+a.yzx),f.x),mix(hash(i+a.yxz+a.yzx),hash(i+1.),f.x),f.y),f.z);
}
const vec3 rose=vec3(1.,.24,.49),cool=vec3(.32,.72,1.),blush=vec3(1.,.73,.62);
vec3 studio(vec3 r,float gloss){
 float key=sat(dot(r,normalize(vec3(-.76,.74,.49))));
 float right=sat(dot(r,normalize(vec3(.79,.53,-.45))));
 float bottom=sat(dot(r,normalize(vec3(.16,-.86,.45))));
 vec3 c=vec3(1.,.92,.88)*(pow(key,16.)*.63+2.3*pow(key,76.*gloss));
 c+=vec3(.68,.81,1.)*(.62*pow(right,21.)+1.37*pow(right,137.*gloss));
 c+=vec3(1.,.68,.66)*band(r.y-.22-.14*r.x,.023/gloss)*(.21+.66*sq(r.x));
 c+=vec3(.75,.84,1.)*band(r.y-.56+.27*r.x,.045/gloss)*.49;
 c+=rose*(.56*pow(bottom,8.)+.47*band(r.y+.64+.24*r.x,.05/gloss));
 c+=vec3(.94,.68,1.)*.32*band(r.y+.13,.26)*sq(r.z);
 return c;
}
void main(){
 vec3 V=normalize(-P),n=normalize(N);
 #ifdef POOL
 float radius=param.y;
 if(length(vec2(pos.x-tank.x,pos.y-wall))>radius)discard;
 float dx=wave(pos+vec3(.003,0.,0.))-wave(pos-vec3(.003,0.,0.));
 float dz=wave(pos+vec3(0.,0.,.003))-wave(pos-vec3(0.,0.,.003));
 n=normalize(mat3(world)*vec3(-dx,.006,-dz));
 #endif
 #ifdef SILK
 n=normalize(cross(dFdx(P),dFdy(P)));
 #endif
 float facing=dot(n,V);
 if(facing<0.)n=-n;
 vec3 r=reflect(-V,n);
 float f=1.-sat(abs(facing)),edge=f*f;
 float key=dot(n,normalize(vec3(-.54,.83,.54)));
 float m=param.x;
 vec3 c;
 float alpha=1.;
 #if defined(BACK) || defined(WALL) || defined(POOL)
 float h=(wave(pos)-pos.y)/tank.w;
 #ifdef WALL
 if(facing<0.||h<0.)discard;
 #endif
 #ifdef BACK
 if(facing>0.||h<0.)discard;
 #endif
 vec3 q=(pos-tank.xyz)/tank.w;
 float t=motion.z;
 q.y+=motion.x*q.x+motion.y*q.z;
 q.z+=.31*sin(.82*t+q.x)+.18*t;
 q.y+=.19*sin(2.8*q.z+q.x*1.55-.88*t);
 q.y+=.38*noise(q*vec3(1.,2.2,.82)+vec3(0.,0.,.24*t));
 q.y+=.095*sin(3.5*q.x+1.86*q.z+q.y*3.+.56*t);
 vec3 a=q*vec3(1.03,5.46,.84);
 float w=noise(a*.88+vec3(.3,-.22*t,0.));
 float w2=noise(a+2.85*w+vec3(.1*t,0.,0.));
 float w3=noise(1.68*a+3.31*w2);
 float u=.33*w3+.49*w2+.18*w;
 float curl=noise(a*vec3(.96,.61,.79)+w*.94);
 float cream=.71*smoothstep(.51,.69,u)+.27*band(u-.43,.021)+.22*band(w2-.52,.022);
 cream+=.64*band(curl-.54,.071)+.23*band(curl-.395,.024);
 vec3 tea=mix(vec3(.743,.186,.292),vec3(.951,.423,.54),smoothstep(.09,.62,u));
 tea=mix(tea,vec3(1.,.825,.712),sat(cream*.655));
 c=tea*(.76+.17*key+.23*sat(1.+q.y*.85))+.095*studio(r,.65)+.11*rose*edge;
 #ifdef BACK
 c=tea*vec3(.95,.81,.83)*(.51+.55*sat(q.y+1.36));
 #endif
 #ifdef WALL
 alpha=.129+.062*sat(h*.84)+.12*edge+.303*sat(cream);
 c*=.82+.18*sat(1.4+q.y);
 alpha+=.27*band(h,.026);
 c+=vec3(1.,.77,.74)*(.45*band(h,.015)+.1*band(h,.06));
 #endif
 #ifdef POOL
 c=c*.88+.223*studio(r,1.)+vec3(.04,.044,.04)+.088*edge;
 // Little foam rings collect around wave crests as the engines spool up.
 vec2 cell=q.xz*17.;
 vec2 id=floor(cell);
 float bubble=length(fract(cell)-.5+.223*sin(id*vec2(391.,735.)+id.yx*2.31));
 float scatter=hash(vec3(id,1.));
 float crest=smoothstep(.30,.52,q.y)*smoothstep(.63,.95,scatter);
 c+=blush*crest*(.29+.37*motion.w)*band(bubble-.19*scatter,.043);
 #endif
 #elif defined(GLASS)
 // Low-opacity centers retain the cockpit expression and the pearls.
 vec3 s=studio(r,1.35);
 s+=vec3(.66,.8,1.)*band(r.y-.79+.06*r.x,.059)*(.41+.65*f);
 s+=vec3(1.,.64,.49)*band(f-.69,.039)*(.28+.28*n.y);
 s+=vec3(.67,.72,.99)*.97*pow(sat(dot(r,normalize(vec3(-.61,.422,-.636)))),47.);
 float rim=pow(f,3.);
 s+=vec3(.88,.92,1.)*band(r.y-.68-.123*r.x,.041)*sq(sat(-r.x))*.77;
 float shine=max(s.r,max(s.g,s.b));
 c=mix(vec3(.98,.54,.73),vec3(.56,.85,1.),.5+.5*n.y)+s*.48;
 alpha=.025+.82*rim+.15*edge+.447*shine;
 if(pos.y<1.34){
    c+=vec3(.12,.14,.24)*band(f,.67);
    alpha+=.19*band(f-.81,.086)+.14*band(r.y-.19+.07*r.x,.035);
 }
 if(pos.y>1.37)alpha*=.48+.52*smoothstep(.29,.84,f);
 if(facing<0.)alpha*=.36;
 c+=blush*band(f-.82,.041)*.22;
 if(facing>0.){
   float light=pow(sat(dot(r,normalize(vec3(-.71,.622,-.34)))),56.);
   c+=vec3(.61,.75,1.)*1.3*light;
   alpha+=.68*light;
 }
 // Rose tint on the narrow transom panes above the rear windows.
 if(param.y>.5){
   c=vec3(.206,.068,.148)+.32*s+.09*rose;
   alpha=.56+.22*edge;
 }
 #elif defined(SILK)
 float t=mod(param.x,2.),u=param.y;
 float groove=u+.014*sin(5.*t+u*10.)+.006*sin(u*44.+6.*t)+.024*sin(7.*t+u*8.+motion.z*.85);
 float satin=noise(vec3(t*3.,groove*34.,.42*motion.z));
 float vein=band(sin(33.*groove),.104);
 float fibers=sin(305.*groove+7.*t)+sin(147.*groove+3.*t);
 float lip=min(min(1.-u,u),1.-t);
 float ripple=.5+.5*cos((u*31.+4.*t)+n.y*4.);
 float amber=smoothstep(.19,1.19,t+.13*sin(10.*u)+.16*ripple);
 c=mix(vec3(.244,.679,.594),vec3(.952,.488,.56),amber);
 c+=.085*cos(vec3(0.,1.96,4.13)+ripple*3.+11.*f+6.*t);
 c+=.062+.08*key+.085*ripple+.032*fibers+.152*satin;
 c+=vec3(1.,.612,.239)*(.747*vein+.54*band(lip,.014))+.294*studio(r,.8);
 alpha=.64+.26*edge+.19*vein+.42*band(lip,.034)+.1*ripple;
 #elif defined(BEADS)
 float l=sat(.49+.52*key);
 c=vec3(.059,.008,.011)+vec3(.126,.027,.006)*l+.18*rose*edge+
    .24*studio(r,2.3)+.183*vec3(1.,.35,.192)*band(n.y+.63,.17);
 c+=vec3(.94,.77,.87)*pow(sat(dot(r,normalize(vec3(-.38,.79,.474)))),125.);
 c+=vec3(.63,.55,.95)*pow(sat(dot(r,normalize(vec3(.52,.81,.26)))),144.);
 // Distant pearls recede into the opaque milk. Keep the ones by the glass dark.
 vec3 localEye=V*mat3(world);
 vec3 radial=pos;
 if(abs(pos.x)>1.76)radial-=vec3(sign(pos.x)*pod.x,pod.y,pod.z);
 else radial.z=(pos.z-1.69)*.36;
 float depth=dot(localEye,radial);
 if(param.x<float(TANK_BEADS)){
   c=mix(c,vec3(.83,.334,.425),.8*(1.-smoothstep(-.79,.266,depth)));
 }else{
   c+=.49*rose*edge+.13*blush*band(f-.66,.1);
 }
 #else
 vec3 base;
 float spec=.19;
 if(m<.5)base=vec3(1.,.875,.74);
 else if(m<1.5)base=vec3(.552,.825,.709);
 else if(m<2.5){base=vec3(.79,.432,.332);spec=.81;}
 else if(m<3.5)base=vec3(1.,.374,.574);
 else if(m<4.5)base=vec3(.115,.048,.104);
 else if(m<5.5)base=rose;
 else if(m<6.5)base=mix(vec3(.988,.332,.548),vec3(1.,.891,.868),smoothstep(.46,.47,fract(param.y)));
 else if(m<7.5)base=vec3(1.,.941,.877);
 else if(m<8.5)base=vec3(.094,.067,.092);
 else if(m<9.5){base=vec3(.08,.029,.045);spec=.23;}
 else if(m<10.5)base=vec3(1.6);
 else if(m<11.5){base=vec3(.082,.034,.052);spec=.32;}

 else if(m<12.5)base=vec3(.91,.192,.354);
 else if(m<13.5)base=vec3(.204,.029,.057);
 else if(m<14.5)base=vec3(.25,.033,.091);
 else base=vec3(.22,.566,.558);
 float light=.585+.35*key+.094*n.y;
 if(m>6.5&&m<8.5)light+=.04;
 c=base*light;
 if(m>6.5&&m<8.5){
   vec2 face=vec2(abs(pos.x),pos.y);
   vec2 d=face-vec2(.199,2.023);
   float coat=noise(pos*vec3(185.,82.,122.))-.5;
   float pile=noise(pos*vec3(441.,190.,255.)+2.*coat)-.5;
   float eyeMask=0.;
   if(m<7.5){
     // Softly feathered teardrop masks and warm cheeks.
     vec2 q=vec2(d.x*.811+d.y*.585,d.y*.811-d.x*.585);
     q.x*=1.+1.46*q.y;
     float dist=length(q/vec2(.116,.155));
     eyeMask=(1.-smoothstep(.88,1.13,dist+.062*coat+.054*pile))*smoothstep(1.27,1.39,pos.z);
     float blushDist=length((face-vec2(.31,1.868))*vec2(.78,1.43));
     c=mix(c,vec3(1.,.407,.542),.76*band(blushDist,.117)*smoothstep(1.31,1.45,pos.z));
     c=mix(c,vec3(.095,.072,.097)*light,eyeMask);
     c*=.81+.19*smoothstep(1.69,1.886,pos.y);
   }
   c*=1.+.095*pile+.076*coat+.134*param.y;
   c+=vec3(.25,.2,.24)*(edge+.21*max(0.,pile)+.16*coat)+.044*blush*sat(-n.y);
 }else if(abs(m-9.)<.5){
   vec2 q=vec2((abs(pos.x)-.173)/.078,(pos.y-2.006)/.087);
   float iris=length(q+vec2(.05,.012));
   float ribs=noise(vec3(normalize(q+vec2(.0001))*46.,.5));
   c=vec3(.047,.021,.048)+vec3(.44,.224,.119)*(.53+.54*ribs)*
     smoothstep(.56,.62,iris)*(1.-smoothstep(.8,.95,iris))*sat(.51-q.y);
   c+=vec3(.43,.27,.22)*band(iris-.79,.036)*sat(.47-q.y);
   c+=vec3(.59,.51,.76)*.23*band(iris-.952,.05)+.25*studio(r,1.6);
   c+=vec3(.16,.14,.22)*smoothstep(.27,.69,q.y)*sat(1.-iris*.5);
   c=mix(c,vec3(.033,.016,.037),smoothstep(.55,.95,param.y));
 }else if(abs(m-11.)<.5){
   c=vec3(.074,.039,.058)+.073*edge*blush+.039*rose*sat(-n.y);
   c+=vec3(.58,.47,.514)*pow(sat(dot(r,normalize(vec3(-.31,.77,.6)))),14.);
 }else if(abs(m-21.)<.5){
   c=vec3(.46,.204,.292)*light+vec3(.26,.12,.18)*sat(-n.y);
   c*=.85+.25*noise(pos*180.);
 }else if(abs(m-22.)<.5){
   c=vec3(1.12,.856,.519)+.27*studio(r,1.3);
 }else{
   if(abs(m-2.)<.5)c*=.42+.44*sat(r.y)+.32*edge;
   c+=spec*studio(r,1.1)*mix(vec3(1.),vec3(1.,.71,.54),step(.85,spec));
   c+=edge*vec3(.17,.18,.29)+.11*rose*sat(-n.y);
 }
 #ifdef PILOT
 // Draw both expressions on the curved muzzle. At rest the two lips
 // coincide, so the tongue and teeth are completely hidden.
 if(abs(m-7.)<.5 && pos.z>1.39 && abs(pos.x)<.15 && pos.y<1.93){
   float smile=smoothstep(.21,.78,motion.w);
   float x=abs(pos.x)/mix(.081,.112,smile);
   float t=min(x,1.);
   float closed=1.876-.013*smoothstep(0.,.85,t);
   float top=mix(closed,1.876+.021*sq(sq(t))-.013*sin(3.14159*t),smile);
   float bottom=mix(closed,1.897-.137*sqrt(max(0.,1.-t*t)),smile);
   float aa=clamp(.55*fwidth(pos.y),.0008,.005);
   float opening=min(top-pos.y,pos.y-bottom);
   if(opening>0.){
     // Keep the smile's original proportions as it opens.
     vec2 uv=vec2(pos.x,1.876+(pos.y-1.876)/max(.001,smile));
     vec2 q=(uv-vec2(0.,1.775))/vec2(.082,.048);
     float lip=length(q);
     vec3 inside=vec3(.154,.021,.045)+.11*rose*sat(1.-q.y);
     inside=mix(inside,vec3(.93,.24,.395)+.17*blush*sat(q.y),1.-smoothstep(.92,1.03,lip));
     inside+=.13*blush*band(lip-.86,.08)*sat(q.y);
     float tooth=length(vec2(abs(uv.x)-.071,uv.y-1.868));
     inside=mix(inside,vec3(1.,.906,.83),1.-smoothstep(.015,.018,tooth));
     c=mix(c,inside,smoothstep(0.,aa,opening));
   }
   float corner=max(0.,x-1.);
   float line=top+.071*smile*corner;
   float thickness=(.004+.005*cos(1.57*t))*(1.-smoothstep(1.,1.16,x));
   float ink=(1.-smoothstep(thickness-aa,thickness+aa,abs(pos.y-line)))*sat(thickness/aa);
   c=mix(c,vec3(.074,.042,.063),ink);
 }
 #endif
 if(m<4.5){
   float ao=smoothstep(.0,.28,abs(pos.y-1.32));
   c*=mix(.75,1.,ao);
   c+=.12*blush*band(r.y-.34,.073);
   c+=.31*blush*band(r.y-.64+.26*r.x,.085)*smoothstep(.3,.93,n.y);
   c*=.84+.164*sat(.5+.67*n.y);
   if(abs(m-2.)<.5)c+=.221*vec3(1.,.64,.76)*band(r.y+.29,.14);
 }
 if(abs(m-6.)<.5){
   c+=.14*vec3(1.,.84,.92)*band(r.x+.65,.16)+.117*blush*edge+.09;
 }
 if(abs(m-5.)<.5)c=vec3(1.42,.31,.613)+vec3(.38,.31,.27)*(.31+.69*motion.w);
 if(abs(m-14.)<.5){
  vec2 xy=vec2(fract(pos.x*2.84+.5)-.5,param.y-.5);
  float gauge=length(xy);
  c+=rose*(.74*band(gauge-.365,.019)+.48*band(gauge-.29,.014)+.95*band(gauge,.075));
  c+=rose*.65*band(gauge-.24,.06)*band(sin(15.*atan(xy.y,xy.x)),.19);
  float angle=2.32-1.78*motion.w+.15*sin(motion.z*3.+floor(pos.x*2.84+.5));
  vec2 needle=vec2(cos(angle),sin(angle));
  c+=blush*.94*band(dot(xy,vec2(needle.y,-needle.x)),.016)*step(0.,dot(xy,needle))*step(gauge,.255);
 }
 #endif
 gl_FragColor=vec4(c,sat(alpha));
}

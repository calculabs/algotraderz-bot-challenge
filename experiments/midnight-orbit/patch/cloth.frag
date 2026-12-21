precision highp float;
varying vec3 N,P,obj;
varying float paintId;
uniform float time,hoverGlow;
uniform vec2 motor;
uniform vec4 darkEye,lightEye;
uniform vec3 drip;
const vec3 stainRed=vec3(.51,.026,.085);
float sat(float f){return clamp(f,0.,1.);}
float band(float x,float k){return exp(-abs(x)*k);}
float hash(vec3 p){
 p=fract(p*.1031);
 p+=dot(p,p.yxz+33.33);
 return fract((p.x+p.y)*p.z);
}
float noise(vec3 p){
 vec3 i=floor(p),u=fract(p);
 u=u*u*(3.-2.*u);
 vec3 x=vec3(1,0,0),y=x.yxz,z=x.yzx;
 return mix(mix(mix(hash(i),hash(i+x),u.x),mix(hash(i+y),hash(i+y+x),u.x),u.y),
            mix(mix(hash(i+z),hash(i+z+x),u.x),mix(hash(i+z+y),hash(i+z+y+x),u.x),u.y),u.z);
}
float pool(vec2 uv,vec2 center,float r){
 return sat(1.35-length(uv-center)/r);
}
float stain(vec3 p,float id,float tufts){
 float s=0.;
 if(p.z>1.1 && abs(p.x)<1.15){
  vec2 q=p.xy;
  s=max(pool(q,vec2(-.81,-.305),.18),pool(q,vec2(-.975,-.08),.13));
  s=max(s,pool(q,vec2(.324,-.051),.173));
  s=max(s,pool(q,vec2(.863,-.244),.181));
  s=max(s,pool(q,vec2(.415,-.568),.13));
  s=max(s,pool(q,vec2(.633,-.49),.18));
  s=max(s,pool(q,vec2(-.638,-.33),.056));
 }else if(p.x>.57 && p.y>.54 && p.z>.6){
  s=max(pool(p.xy,vec2(.837,.976),.138),pool(p.xy,vec2(1.081,.698),.178));
 }else if(p.y<.3 && p.x>1.24){
  s=pool(p.xz,vec2(1.819,.46),.205);
 }
 if(id==0. && p.y<-.74){
   vec2 q=(p.xz-drip.xz)*vec2(1.,.72);
   s=max(s,pool(q,vec2(0.),.126));
   s=max(s,pool(q,vec2(.046,.105),.067));
 }
 if(s<.001)return 0.;
 float spat=noise(p*37.)*.6+noise(p*92.)*.24+.16*tufts;
 return smoothstep(.77,.89,.56*s+spat);
}
float spec(vec3 r,vec3 l,float k){return pow(sat(dot(r,normalize(l))),k);}
// Tapered cuts in the felt, sampled in hull coordinates so they remain flush
// with the curved bow. The nap breaks up the edges as each cut narrows.
float splitFelt(vec2 p,vec2 a,vec2 b,float start,float end,float aa){
 vec2 axis=b-a;
 float t=sat(dot(p-a,axis)/dot(axis,axis));
 float width=mix(start,end,t);
 float d=length(p-a-t*axis);
 return (1.-smoothstep(.25*width,1.35*width+aa,d))*sat(width/aa);
}
float buttonCracks(vec2 p,float nap,float aa){
 vec2 q=p+.013*vec2(noise(vec3(p*63.,3.))-.5,noise(vec3(p*51.,7.))-.5)+.003*nap;
 if(p.y>.49){
   vec2 fork=vec2(-.403,.62);
   float f=splitFelt(q,fork,vec2(-.49,.753),.006,.001,aa);
   f=max(f,splitFelt(q,fork,vec2(-.319,.619),.0045,0.,aa));
   return max(f,splitFelt(q,fork,vec2(-.479,.506),.005,0.,aa));
 }
 float f=splitFelt(q,vec2(-.57,-.058),vec2(-.608,-.144),.006,.003,aa);
 f=max(f,splitFelt(q,vec2(-.608,-.144),vec2(-.645,-.173),.003,0.,aa));
 f=max(f,splitFelt(q,vec2(-.519,-.09),vec2(-.542,-.174),.006,.0035,aa));
 f=max(f,splitFelt(q,vec2(-.542,-.174),vec2(-.584,-.218),.0035,0.,aa));
 f=max(f,splitFelt(q,vec2(-.542,-.174),vec2(-.537,-.221),.002,0.,aa));
 return max(f,splitFelt(q,vec2(-.463,-.102),vec2(-.48,-.244),.006,0.,aa));
}
void main(){
 vec3 n=normalize(N),v=normalize(-P);
 if(dot(n,v)<0.)n=-n;
 vec3 r=reflect(-v,n);
 float id=floor(paintId+.5);
 bool handle=id==29.;
 bool windup=id==22.||id==23.||handle;
 if(windup)id=1.;
 if(id==30.||id==31.)id=0.;
 if(id==32.)id=1.;
 float rim=pow(1.-sat(dot(n,v)),2.67);
 vec3 hi=vec3(1.,.84,.76),blue=vec3(.51,.59,1.),pink=vec3(1.,.136,.515);
 float key=sat(dot(n,normalize(vec3(-.46,.83,.54))));
 float fill=sat(dot(n,normalize(vec3(.87,.45,-.3))));
 vec3 light=vec3(.37,.296,.373)+hi*.69*key+vec3(.45,.24,.32)*fill+vec3(.16,.145,.26)*sat(-n.x);
 float grain=hash(floor(obj*449.))-.5;
 float aa=max(.0003,.55*length(fwidth(obj.xy)));
 float rad=length(vec2(abs(obj.x)-1.626,obj.y+.385));
 float spill=.25*band(rad-.29,4.)*(band(obj.z-.8,4.)+band(obj.z+.86,3.));
 // Each button lights from inside its turned rim. Let a little pink
 // spill onto the felt, leaving the crossed threads silhouetted.
 vec4 eye=obj.x<0.?darkEye:lightEye;
 float eyeRadius=length(obj-eye.xyz)*eye.w;
 if(id<=3.||id==15.||id==18.||id>=20.&&id<=21.){
  // Low-frequency tufts bend the grain of the shorter velvet fibres.
  float tufts=noise(obj*28.)-.5;
  vec3 f=obj*vec3(217.,86.,191.);
  f.x+=obj.y*54.+tufts*5.;
  float nap=noise(f)-.5;
  float pile=tufts*.135+nap*.28+grain*.09;
  vec3 c=vec3(.972,.863,.784);
  if(id==1.||id==20.)c=vec3(.123,.099,.151);
  if(paintId==32.)c=vec3(.255,.145,.204);
  if(id==2.)c=vec3(.95,.411,.551);
  if(id==3.)c=vec3(.755,.124,.254);
  // Counter the rose light so the exposed batting reads as warm smoke gray.
  if(id==15.)c=vec3(.696,.756,.661);
  if(id==18.)c=vec3(.56,.108,.29);
  if(id==21.)c=vec3(1.,.914,.84);
  if(windup){
    // Sample before rotation so each spatter stays in the same fibres.
    if(handle)c=vec3(.79,.321,.475);
    float spatter=noise(obj*41.)+.28*tufts+.25*nap-(handle?.164:0.);
    c=mix(c,stainRed*(.93+tufts*.52),smoothstep(.662,.755,spatter));
  }else if(id!=15.&&id!=18.)c=mix(c,stainRed*(.89+tufts*.52),stain(obj,id,tufts+.5)*.96);
  float ao=1.;
  if((id==0.||id==20.)&&obj.z>1.12){
    if(id==0. && abs(obj.x)<.27 && obj.y>.19 && obj.y<.8){
      // Cut only the original face. The folded edges overlap the cut.
      float t=sat((obj.y-.222)/.544);
      float w=pow(max(0.,sin(3.14159*t)),.74)*(1.-.79*smoothstep(.74,.96,t));
      float dx=abs(obj.x-.033-.085*t-.011*sin(12.56637*t)*w);
      if(paintId==0. && dx<.103*w)discard;
      float edge=length(vec2(max(0.,dx-.092*w),obj.y-.222-.544*t));
      ao-=.28*band(edge,35.);
      if(paintId==31.)ao*=.55+.14*tufts;
    }
    if(id==0. && obj.x>-.66 && obj.x<-.30 && (obj.y>.49 || obj.y<-.05)){
      c*=1.-.91*buttonCracks(obj.xy,nap,aa);
    }
    float a=length(obj.xy-vec2(-.412,.143))-.298;
    float b=length(obj.xy-vec2(.46,.149))-.161;
    ao-=.51*band(max(0.,min(a,b)),27.);
    ao-=.33*band(length((obj.xy-vec2(0.,-.393))/vec2(.515,.365))-1.,16.);
    ao-=.17*band(obj.z-.84,9.);
  }
  if(id==21.)ao-=.54*band(length(obj.xy-vec2(0.,-.15)),13.);
  if(id==1.||id==2.)ao*=.64+.36*smoothstep(1.,1.46,abs(obj.x)+abs(obj.z)*.36+obj.y);
  c=c*light*ao*(1.+pile)+vec3(.24,.165,.207)*pile;
  c+=rim*(.16+.22*key+nap*.28)*(n.x>0.?vec3(1.,.44,.63):blue);
  if(id==15.){
    // Keep the hull's short fibres on top of the moving pearly currents.
    vec2 q=(obj.xy-vec2(.071,.471))*vec2(9.6,6.1);
    q.x-=.24*q.y;
    float a=3.7*q.y+1.6*q.x-1.3*time;
    float b=5.5*q.x+1.1*sin(a)+.82*time;
    vec3 wet=normalize(n+.105*vec3(sin(b),cos(a+.5*sin(b)),sin(a+b)));
    vec3 reflection=reflect(-v,wet);
    q+=.16*refract(-v,wet,.74).xy+.045*vec2(sin(a),cos(b));
    float radius=length(q);
    float phase=atan(q.y,q.x)+6.1*radius-.87*time;
    float stream=radius+.15*sin(phase)+.044*sin(3.*phase+.82*time);
    float current=sin(8.*stream+time+.63*sin(b));
    // Moving highlights over the batting.
    float sheen=band(reflection.y+.21*reflection.x-.52,14.);
    c*=.95+.095*current-.15*(1.-smoothstep(.06,.54,radius));
    c+=hi*(.07*band(stream-.56,12.)+.06*band(current-.83,7.)+.11*sheen*(.96+nap));
    c+=hi*.12*spec(reflection,vec3(-.56,.79,.28),24.);
  }
  if(windup){
    float flakes=noise(obj*vec3(93.,118.,81.)+13.)+.15*nap;
    float glint=band(r.y-.4*r.x+.18,6.)+.55*rim;
    vec3 pinkFlecks=vec3(.89,.36,.56)*(light+.16+.56*glint);
    c=mix(c,pinkFlecks,smoothstep(.746,.864,flakes));
  }
  c+=hoverGlow*vec3(1.,.044,.24)*.61*band(eyeRadius-1.,6.);
  gl_FragColor=vec4(c+spill*pink,1.);return;
 }
 if(id==9.||id==10.){
   vec3 c=id==9.?vec3(.99,.744,.544):vec3(.087,.047,.068);
   gl_FragColor=vec4(c*(light+.15*grain)+.08*rim,1.);return;
 }
 vec3 env=hi*(1.27*spec(r,vec3(-.61,.82,.27),39.)+1.48*spec(r,vec3(-.61,.82,.27),430.));
 env+=blue*(.81*spec(r,vec3(-.73,.28,-.63),22.)+.67*band(r.y-.25*r.x-.71,66.));
 env+=vec3(1.,.74,.87)*(.57*band(r.y+.15*r.x-.53,49.)+.3*band(r.y+.15*r.x-.57,117.)+1.17*spec(r,vec3(.72,.61,-.39),64.));
 env+=pink*(.57*band(r.y+.39,24.)+.19*band(r.y+.39,5.))+.43*blue*rim;
 env+=hi*(.42*band(abs(r.x)-.86,36.)+.31*band(r.y-.21*r.x-.85,8.));
 if(id==28.){
   // Amber coil under a rose glass dome, deepening to violet at the edge.
   vec2 q=(vec2(abs(obj.x),obj.y)-motor)/.092;
   float d=length(q);
   vec3 lens=mix(vec3(1.,.24,.06),vec3(.96,.012,.36),smoothstep(.06,.64,d));
   lens=mix(lens,vec3(.26,.016,.54),smoothstep(.55,.96,d));
   float wire=abs(q.y-.16*sin(15.*q.x));
   float coil=(1.-smoothstep(.41,.55,abs(q.x)))*band(wire,10.);
   lens+=vec3(.86,.63,.13)*(coil+.25*band(wire,3.)*(1.-smoothstep(.45,.66,d)));
   lens+=pink*(.5*band(d-.83,21.)+.21*hoverGlow);
   lens+=vec3(1.,.72,.94)*spec(r,vec3(-.56,.79,.28),22.)+.14*env;
   gl_FragColor=vec4(lens,1.);return;
 }
 if(id==26.||id==27.){
   vec3 red=stainRed*(.89*light+.11*rim);
   gl_FragColor=vec4(red+.055*env+hi*.32*spec(r,vec3(-.32,.65,.7),70.),1.);return;
 }
 if(id==14.){
   gl_FragColor=vec4(vec3(.185,.046,.156)+pink*.118+env*.74+rim*blue*.39,.32+.42*rim+.19*sat(length(env)));return;
 }
 if(id==17.){
   float d=length(vec2(abs(obj.x)-.21,obj.y-.931));
   gl_FragColor=vec4(.035+pink*(.22+band(d-.057,280.)+.9*band(d,168.)),1.);return;
 }
 if(id==12.||id==13.){
   gl_FragColor=vec4(id==12.?vec3(1.,.87,.958):vec3(1.,.155,.494),1.);return;
 }
 if(id==11.){gl_FragColor=vec4(.018,.008,.022,1.);return;}
 if(id==24.){
   vec3 c=vec3(.033,.021,.036)+.16*blue*rim;
   c+=hi*(.44*spec(r,vec3(.24,.72,.65),6.)+1.1*spec(r,vec3(.24,.72,.65),24.));
   c+=blue*.48*spec(r,vec3(-.6,.59,.51),45.);
   gl_FragColor=vec4(c,1.);return;
 }
 vec3 c=vec3(.61,.58,.656);
 float shine=.62;
 if(id==4.)c=vec3(.909,.515,.247);
 if(id==5.)c=vec3(.395,.197,.132);
 if(id==6.)c=vec3(.989,.42,.593);
 if(id==7.){c=vec3(.067,.038,.074);shine=.32;}
 if(id==8.)c=vec3(.984,.904,.86);
 if(id==19.){c=vec3(.226,.089,.184);shine=.35;spill+=.42*band(rad-.141,9.);}
 if(id==4.||id==5.||id==16.||id==19.){
  c*=.69+.33*sin(7.*r.x+2.*r.y)+.09*grain+.23*noise(obj*13.);
  env*=mix(vec3(1.),c,.44);
 }
 vec3 finish=c*light+env*shine+spill*pink;
 if((id==7.||id==8.) && eyeRadius<1.1){
   vec3 lit=vec3(1.,.03,.22)*(.25+.68*band(eyeRadius-.89,5.)+.25*band(eyeRadius,1.8));
   lit+=vec3(1.,.59,.69)*band(eyeRadius-.9,25.);
   finish=mix(finish,finish*(id==8.?.5:1.)+lit,hoverGlow);
 }
 gl_FragColor=vec4(finish,1.);
}

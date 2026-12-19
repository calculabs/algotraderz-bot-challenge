precision highp float;
varying vec3 obj,N,P;
varying float paintId;
uniform float time;
float sat(float x){return clamp(x,0.,1.);}
float band(float a,float k){return exp(-abs(a)*k);}
float orb(vec3 r,vec3 d,float p){return pow(sat(dot(r,normalize(d))),p);}
float circle(vec2 p,float radius,float blur){return 1.-smoothstep(radius-blur,radius+blur,length(p));}
vec3 pink=vec3(1.,.025,.48);
vec3 glow=vec3(1.,.826,.986);
vec3 dark=vec3(.034,.009,.059);
vec3 panda(vec3 c,vec3 env){
  vec2 p=vec2(abs(obj.x),obj.y);
  vec2 q=p-vec2(.392,.055);
  q=mat2(.854,.52,-.52,.854)*q;
  float patchMask=circle(q/vec2(.213,.157),1.,.015);
  c=mix(c,dark+.18*env+vec3(.085,.036,.083)*sat(.65+q.y*4.),patchMask);
  // Fold the lit eye and its two catchlights into a soft smiling blink.
  float phase=mod(time,9.5);
  float blink=1.-smoothstep(.018,.125,min(abs(phase-3.1),abs(phase-7.56)));
  vec2 eye=p-vec2(.341,.084);
  eye.y+=(eye.x*eye.x*4.-.014)*blink;
  eye.y/=1.-.91*blink;
  float pupil=circle(eye,.096,.004);
  vec3 iris=vec3(.056,.011,.086)+.114*env+pink*(band(length(eye)-.086,170.)*.51+.11);
  vec2 glint=eye-vec2(-.016,.026);
  iris+=pink*1.12*band(length(glint),15.)+glow*1.32*circle(glint,.039,.003);
  iris+=glow*(circle(eye+vec2(.026,.041),.013,.001)+circle(eye-vec2(.047,-.015),.008,.002));
  c=mix(c,iris,pupil);
  vec2 cheek=(p-vec2(.569,-.106))/vec2(.111,.064);
  float blush=.62*circle(cheek,1.,.055);
  c=mix(c,vec3(1.,.215,.644),blush);
  c+=vec3(.4,.023,.138)*exp(-dot(cheek,cheek)*.51)*.18;
  c-=blush*vec3(.039,.17,.08)*circle(cheek,.64,.03)*smoothstep(.77,.96,cos(cheek.x*16.-cheek.y*3.));
  vec2 mouth=p-vec2(.074,-.042);
  float smile=abs(length(mouth)-.081);
  float rim=1.-smoothstep(.009,.015,smile);
  rim*=1.-smoothstep(-.088,-.081,p.y);
  rim=max(rim,circle(p-vec2(.143,-.084),.012,.002));
  rim=max(rim,circle(vec2(p.x,max(abs(p.y+.061)-.023,0.)),.011,.002));
  c=mix(c,vec3(.047,.008,.058),rim);
  return c;
}
vec3 consolePanel(){
  vec2 uv=vec2((abs(obj.x)-.62+.065*(obj.y-.5)/.213)/.36,(obj.y-.5)/.213);
  vec2 q=uv*vec2(1.5,1.);
  float r=length(q);
  float ring=band(r-.332,67.)+band(r-.21,63.)+.5*band(r-.36,83.);
  float tick=step(.31,r)*step(r,.38)*step(.66,cos(atan(q.y,q.x)*36.+time));
  float readout=step(.437,abs(q.x))*step(abs(q.x),.613+.078*sin(floor(q.y*12.)*5.+time))*step(.74,fract(q.y*12.));
  float axes=max(band(q.x,220.),band(q.y,220.));
  float sweep=pow(sat(dot(q/max(r,.001),vec2(sin(time),cos(time)))),24.)*step(r,.31);
  return dark+pink*(.29+.41*sweep+.24*axes)+glow*(ring+.72*tick+.89*readout+1.4*band(r,24.)+.48*band(abs(q.y)-.43,90.));
}
void main(){
  vec3 n=normalize(N),v=normalize(-P);
  if(dot(n,v)<0.)n=-n;
  float id=floor(paintId+.5);
  float rim=pow(1.-sat(dot(n,v)),2.6);
  vec3 r=reflect(-v,n);
  vec3 blue=vec3(.45,.68,1.);
  float arc=r.y-.21*r.x;
  vec3 env=blue*(.22*band(arc-.73,7.)+.7*band(arc-.73,85.));
  env+=vec3(1.,.84,.98)*(.9*orb(r,vec3(-.62,.83,.32),39.)+1.64*orb(r,vec3(-.62,.83,.32),520.));
  env+=glow*(orb(r,vec3(.8,.51,-.37),48.)+.98*orb(r,vec3(.81,.52,-.33),350.));
  env+=blue*(.49*orb(r,vec3(-.7,.56,-.7),19.)+.92*orb(r,vec3(-.7,.56,-.7),120.));
  env+=pink*(.67*band(r.y+.14*r.x+.4,36.)+.23*band(r.y+.42,7.));
  env+=glow*(.46*band(arc-.064,86.)+.53*band(abs(r.x)-.9,51.));
  env+=rim*(.34*blue+.46*glow);
  // Reflections of the pink strip lights and the cool hangar ceiling.
  float sweep=r.y+.245*r.x-.38;
  vec3 lights=glow*(.64*band(sweep,118.)+.24*band(sweep-.046,128.))+
    blue*.85*band(r.y-.09*r.x-.83,96.)+
    pink*.72*band(r.x-.14*r.z-.72,76.);
  env+=lights*.52;
  // Black enamel reflects the recessed lamps. Keep the cavities in shadow.
  if(id==22.||id==13.){
    float spill=.37*band(obj.y+.442,24.)+.42*band(obj.y+.864,22.)+.32*band(obj.y+1.18,25.);
    vec3 c=vec3(.024,.006,.033)+.21*env+pink*spill;
    gl_FragColor=vec4(id==13.?c*.32:c,1.);return;
  }
  if(id==23.){
    float center=obj.y>-.6?-.4345:(obj.y>-1.?-.8655:-1.1775);
    float edge=smoothstep(.012,.034,abs(obj.y-center));
    gl_FragColor=vec4(mix(glow,vec3(1.,.24,.69),edge),1.);return;
  }
  if(id==24.){
    vec3 c=vec3(.75,.624,.797)*(.78+.18*n.z+.22*n.y)+.37*env;
    c+=pink*(.21*band(obj.y+.566,18.)+.15*band(obj.y+1.,14.));
    gl_FragColor=vec4(c,1.);return;
  }
  if(id==19.){
    float d=length(vec2(abs(obj.x)-1.552,obj.y+.099));
    vec3 c=vec3(.036,.007,.043)+.175*env+pink*(.194*band(d-.148,57.)+.21*band(d-.241,81.)+.125*pow(sat(obj.z*2.),4.));
    gl_FragColor=vec4(c,1.);return;
  }
  if(id==15.){
    // Blush fleece with darker roots and a soft edge along the tufts.
    vec3 delta=obj-vec3(0.,-.102,-1.541);
    vec3 d=normalize(delta);
    vec3 fibers=fract(floor(delta*433.)*vec3(.1031,.103,.0973));
    fibers+=dot(fibers,fibers.yzx+33.33);
    float nap=fract((fibers.x+fibers.y)*fibers.z)-.5;
    float key=sat(dot(d,normalize(vec3(.41,.81,-.54)))*.54+.53);
    vec3 fluff=mix(vec3(.815,.515,.71),vec3(.995,.826,.915),key);
    float tips=smoothstep(.228,.262,length(delta));
    fluff+=vec3(.032,.042,.037)*(tips+.52*rim)+.087*nap;
    fluff*=1.-.16*smoothstep(-.02,.49,d.z);
    gl_FragColor=vec4(fluff,1.);return;
  }
  if(id==16.||id==17.){
    float weave=sin(obj.x*719.)*sin(obj.y*623.);
    vec3 cloth=id==16.?vec3(.933,.157,.46):vec3(1.,.87,.934);
    gl_FragColor=vec4(cloth*(.86+.17*n.y+.08*n.z+.041*weave)+.095*env,1.);return;
  }
  if(id==18.){
    vec3 metal=vec3(.118,.04,.138)+.29*env+pink*(.072+.31*sat(n.y)+.26*abs(n.x));
    gl_FragColor=vec4(metal,1.);return;
  }
  if(id==7.){
    // Tinted, see-through bubble with a grazing-angle planetary reflection.
    float limb=r.y+.32+.38*r.x*r.x-.14*r.x;
    float edge=smoothstep(.35,.9,abs(r.x))+.4*smoothstep(.56,.99,r.y);
    float panels=pow(sat(cos(atan(r.z,r.x)*19.+3.*r.y)),5.);
    vec3 ref=env*.34+blue*.093*band(limb,88.)+lights*.23*edge;
    // Fragmented light strips reflected across the canopy shoulders.
    float phi=atan(r.x,r.z);
    float strip=pow(sat(cos(18.*phi+6.*r.y)),6.);
    float top=smoothstep(.37,.87,r.y);
    ref+=pink*(.11+.39*strip)*band(r.y-.79-.094*r.x,42.);
    ref+=glow*.4*strip*band(r.y-.643+.024*r.x,64.);
    ref+=blue*.63*orb(r,vec3(-.61,.87,-.36),91.);
    ref+=glow*(.32*band(r.x+.31*r.z+.43,64.)+.19*strip*band(arc-.84,21.))*top;
    ref+=glow*(.24*panels*band(arc-.68,36.)+.5*band(arc-.51,113.))*edge;
    ref+=pink*edge*(.23*band(abs(r.y)-.37,39.)+.22*panels*band(r.y+.2,16.));
    // Keep the forward sight line open. Highlights intensify toward the rim.
    float frame=smoothstep(.45,.95,abs(obj.x))+.9*smoothstep(.72,1.02,obj.y);
    ref*=.236+.86*sat(frame);
    ref+=vec3(.58,.65,1.)*.62*orb(r,vec3(-.57,.89,-.37),120.);
    ref+=pink*.29*band(r.y+.31*r.x-.65,72.)*smoothstep(.37,.98,abs(obj.x));
    float reflection=max(ref.r,max(ref.b,ref.g));
    gl_FragColor=vec4(vec3(.049,.007,.124)+ref*1.45,sat(.173+rim*.474+.839*reflection));
    return;
  }
  if(id==8.){gl_FragColor=vec4(consolePanel(),1.);return;}
  float pulse=.5+.5*sin(time*2.71);
  if(id==5.||id==11.||id==12.||id==14.){
    vec3 c=glow;
    if(id==11.)c=mix(pink,glow,.56+.44*pulse);
    if(id==12.)c=vec3(1.,.35+.16*pulse,.72);
    if(id==14.)c=vec3(1.,.21,.58);
    gl_FragColor=vec4(c,1.);return;
  }
  vec3 paint=vec3(.982,.876,1.);
  float gloss=.57;
  if(id==20.){paint=vec3(.831,.737,.899);gloss=.65;}
  if(id==21.){paint=vec3(.093,.014,.11);gloss=.21;}
  if(id==1.){paint=vec3(.978,.384,.667);gloss=.55;}
  if(id==2.){paint=vec3(.043,.013,.072);gloss=.61;}
  if(id==3.){paint=vec3(.042,.014,.058);gloss=.085;}
  if(id==4.){paint=vec3(.099,.047,.162);gloss=1.1;}
  if(id==9.||id==10.){paint=vec3(.31,.099,.221);gloss=.21;}
  vec3 c=paint*(.333+.422*sat(n.y)+.35*sat(n.z)) + env*gloss*.81;
  c+=blue*.208*sat(-n.y)+pink*.128*sat(n.x);
  if(id==0.||id==1.||id==20.){
    float facing=sat(dot(n,v));
    vec3 pearl=mix(vec3(.67,.77,1.),vec3(1.,.61,.78),sat(r.x*.8+.43));
    c+=.18*pearl*(1.-facing)+.38*env*pow(1.-facing,1.3);
    c*=.89+.14*sat(n.y);
  }
  if(id==2.||id==4.){
    float lateral=abs(obj.x);
    c+=pink*.194*band(abs(obj.y+.099)-.09,14.)*smoothstep(1.18,1.62,lateral);
    c+=glow*.32*band(arc+.56,113.);
  }
  if(id==6.){
    float inset=smoothstep(.81,1.,abs(obj.x));
    c=panda(paint*(.734+.20*n.y+.16*n.z)+env*(.14+.19*inset),env);
    c+=blue*.053*sat(n.z);
    c-=vec3(.057,.098,.065)*inset;
    c*=1.-.17*smoothstep(.985,1.26,abs(obj.x));
    c+=.06*env;
  }
  if(id==10.&&obj.z>.226){
    vec2 p=vec2(abs(obj.x),obj.y-.699);
    float ears=circle(p-vec2(.071,.05),.029,.003);
    c=mix(c,glow,ears);
    c=mix(c,dark,circle(p-vec2(.071,.05),.023,.002));
    c=mix(c,glow,circle(p*vec2(.728,1.),.071,.003));
    vec2 q=p-vec2(.043,.006);
    q=mat2(.84,.54,-.54,.84)*q;
    c=mix(c,dark,circle(q*vec2(.82,1.19),.021,.002));
    c+=glow*circle(p-vec2(.04,.009),.006,.002);
    float mouth=band(length(p-vec2(.01,-.016))-.011,350.)*step(p.y,-.018);
    c=mix(c,dark,max(sat(1.8*mouth),circle(p+vec2(0.,.011),.009,.002)));
  }
  if(id==9.||id==10.){
    c+=pink*(.54*band(abs(obj.x)-.192,25.)+.48*band(obj.y-.821,34.));
  }
  if(id==3.&&obj.y>.43&&abs(obj.x)>.6&&obj.z>=.012)c+=pink*(.066+.23*pulse)*band(length(vec2(abs(obj.x)-.957,obj.y-.79))-.302,15.);
  if(id==2.||id==4.)c+=pink*.29*band(obj.y+.445,14.);
  if(abs(obj.x)>1.12 && abs(obj.x)<1.94 && obj.y<.279 && obj.z>.21)c+=pink*.22*band(obj.z-.53,10.);
  if(id==4.&&obj.z>.12&&obj.z<.47&&abs(obj.x)>1.17)c*=.66;
  if(id==0.||id==1.){
    // Contact shadow where the pom meets the back panel.
    c*=1.-.41*exp(-33.*dot(obj-vec3(0.,-.126,-1.47),obj-vec3(0.,-.126,-1.47)));
    // Soft contact shadows underneath the wing roots and ears.
    vec3 pos=vec3(abs(obj.x),obj.y,obj.z);
    c*=1.-.42*exp(-9.*dot(pos-vec3(1.24,.19,-.19),pos-vec3(1.24,.19,-.19)));
    c*=1.-.43*exp(-11.*dot(pos-vec3(.86,.731,.077),pos-vec3(.86,.731,.077)));
  }
  if(id==2.||id==4.||id==6.||id==0.){
    vec3 p=vec3(abs(obj.x),obj.y,obj.z);
    float joint=distance(p,vec3(1.247,.093,.527));
    c*=1.-.47*exp(-joint*joint*8.);
    if(obj.z>.8) c*=1.-.23*smoothstep(.91,1.3,p.x);
    if(obj.z>.07 && p.x>1.3 && p.y<.34)c*=1.-.42*smoothstep(.046,.29,p.y);
  }
  gl_FragColor=vec4(c,1.);
}

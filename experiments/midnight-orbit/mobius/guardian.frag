precision highp float;
varying vec3 P,N,local;
varying float id, exposure;
uniform float clock,light,drive;
uniform vec2 gazeOffset;

float hash(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));
  a+=dot(a,a.yzx+19.19);
  return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
float cloud(vec2 p){
  return .53*noise(p)+.27*noise(p*2.23)+.13*noise(p*5.3)+.07*noise(p*13.);
}
// Irregular pebbled scales with a darker groove at each boundary.
float scales(vec2 p, out vec2 slope){
  vec2 cell=floor(p),f=fract(p);
  float nearD=4.,farD=4.;
  vec2 offset=vec2(0.);
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
    vec2 q=vec2(float(x),float(y));
    vec2 d=q+.18+.64*vec2(hash(cell+q),hash(cell+q+66.))-f;
    float r=dot(d,d);
    if(r<nearD)offset=d;
    farD=min(farD,max(nearD,r));
    nearD=min(nearD,r);
  }
  float bevel=smoothstep(.0,.122,farD-nearD);
  slope=offset*(1.1+1.3*(1.-bevel));
  return bevel*(1.-.49*nearD+.53*dot(offset,vec2(.53,-.84)))+
         .5*exp(-18.*abs(farD-nearD-.145))*max(0.,-offset.y);
}
void main(){
  vec3 eye=normalize(-P),n=normalize(N);
  if(dot(n,eye)<0.)n=-n;
  vec3 r=reflect(-eye,n);
  float rim=pow(1.-clamp(dot(eye,n),0.,1.),3.);
  vec3 key=normalize(vec3(-.81,.53,.25));
  float diffuse=.37+.77*max(0.,dot(n,key))+.09*max(0.,n.z);
  float spec=pow(max(0.,dot(r,normalize(vec3(-.43,.79,.44)))),21.);
  float band=.7*exp(-12.*abs(r.y+.25*r.x-.44))+.53*exp(-21.*abs(r.x-.64));
  vec2 p=local.xy+local.z*vec2(.38,.59);
  float grain=hash(floor(p*780.));
  vec3 base=vec3(.091,.088,.163),emission=vec3(0.);
  float gloss=.65;
  float charge=.25*light+.65*drive;
  int m=int(id+.5);
  if(m==1){base=vec3(.69,.48,.29);gloss=.56;}
  if(m==2||m==3||m==13||m==19){
    vec2 uv=m==19?vec2(atan(local.x,local.z+.049)*.244,local.y):local.xy+vec2(.35*local.z,.52*local.z);
    float bright=m==3?.66:m==19?1.-smoothstep(-.078,.056,local.y+.214*abs(local.x)-.074*local.z):.0;
    float size=m==19?mix(23.,91.,1.-smoothstep(-.031,.072,local.y)):m==13?25.:53.;
    vec2 cell=uv*size;
    vec2 slope,pores;
    float stone=scales(cell+.117*noise(1.9*cell),slope);
    float fine=scales(uv*115.,pores);
    float bump=mix(stone,fine,.17+.21*bright);
    base=mix(vec3(.162,.19,.342),vec3(.776,.694,.658),bright);
    base*=mix(.385+.764*bump,.822+.203*bump,bright)*(.937+.115*grain);
    gloss=.08+.23*bump*bump;
    // Relief follows the actual object surface, with finer pores on the lips.
    vec3 dx=dFdx(P),dy=dFdy(P);
    vec3 a=cross(dy,n),b=cross(n,dx);
    float area=dot(dx,a);
    float depth=mix(.22,.04,bright);
    slope=mix(slope,pores,.14);
    vec3 gradient=dot(dFdx(uv),slope)*a+dot(dFdy(uv),slope)*b;
    n=normalize(n-sign(area)*depth*gradient/max(abs(area),.000002));
    r=reflect(-eye,n);
    diffuse=.38+.75*max(0.,dot(n,key))+.12*max(0.,n.z);
    spec=pow(max(0.,dot(r,normalize(vec3(-.67,.61,.41)))),17.);
    if(m==13 && local.z<0.)base=mix(base,vec3(.58,.49,.52)*bump,.41);
    if(m==19){
      // Darken the orbits, preserve softer pigment over the muzzle.
      vec2 q=vec2(abs(local.x)-.122,local.y-.036);
      base*=1.-.35*exp(-dot(q,q)*255.)*smoothstep(.035,.092,local.z);
    }
  }
  if(m==4){base=vec3(.143,.068,.063);gloss=.02;}
  if(m==5){base=vec3(.66,.155,.111)*(.67+.48*grain);gloss=.11;}
  if(m==6){base=vec3(.926,.771,.662);gloss=.39;}
  if(m==7){emission=vec3(.73,1.,.21)*(1.+charge);gloss=.18;}
  if(m==8){emission=vec3(.5,.212,1.)*(.84+charge+.19*sin(clock*2.+local.x*5.));}
  if(m==9){
    vec2 q=(local.xy+local.z*vec2(-.59,.28))*5.;
    float f=cloud(q*1.34+vec2(cloud(q*1.9),.44*local.z));
    float tint=cloud(q*3.+f);
    float vein=exp(-12.*abs(f-.58+.12*(tint-.5)));
    vec3 opal=mix(vec3(.62,.21,.97),vec3(.06,.93,.92),smoothstep(.41,.85,tint+.135*sin(4.*r.x)));
    opal=mix(opal,vec3(1.,.46,.296),smoothstep(.66,.89,cloud(9.*q)));
    base=vec3(.18,.17,.24)+opal*(vein*.77+.181*f)*(.2+.49*grain);
    emission=opal*(.04+.16*drive)*vein+vec3(.88,.82,1.)*pow(grain,150.)*.44;
    gloss=.51;
    emission+=opal*.18*vein+vec3(.59,.45,.86)*pow(max(0.,dot(r,normalize(vec3(-.21,.65,.63)))),6.)*.58;
  }
  if(m==10||m==14){
    base=(m==10?vec3(.14,.13,.192):vec3(.102,.095,.157))*(.72+.54*grain);
    gloss=.145;
  }
  if(m==11){base*=smoothstep(.55,1.21,length(local.xz));gloss=.06;}
  if(m==12){
    vec3 view=normalize(local-vec3(.628,1.006,-.047));
    vec2 sky=vec2(atan(view.x,view.z),asin(clamp(view.y,-1.,1.)))*31.;
    float star=hash(floor(sky));
    vec2 d=fract(sky)-.5;
    float spark=exp(-dot(d,d)*69.)*smoothstep(.89,1.,star);
    base=vec3(.012,.007,.045);
    emission=vec3(.74,.7,1.)*spark*(1.+charge)+vec3(.37,.13,.93)*(.02+rim*.86);
    gloss=0.;
  }
  if(m==15){base=vec3(.235,.191,.275);gloss=.16;}
  if(m==16){
    vec2 uv=vec2(abs(local.x)-.106-sign(local.x)*gazeOffset.x,local.y-gazeOffset.y);
    float d=length(uv);
    float rays=sin(atan(uv.y,uv.x)*53.)*.09;
    vec3 amber=mix(vec3(.28,.067,.029),vec3(1.,.583,.184),clamp(.19-uv.y*25.+rays,0.,1.));
    base=mix(vec3(.679,.569,.499),vec3(.105,.035,.032),1.-smoothstep(.032,.034,d));
    base=mix(base,amber,1.-smoothstep(.028,.03,d));
    base=mix(base,vec3(.04,.014,.028),1.-smoothstep(.017,.019,d));
    base*=1.-.74*smoothstep(-.022,.012,uv.y);
    vec2 spark=uv+vec2(sign(local.x)*.011,-.005);
    emission=.138*base+vec3(1.,.49,.11)*drive*smoothstep(.016,.022,d)*(1.-smoothstep(.026,.031,d));
    emission+=vec3(1.,.91,.855)*exp(-dot(spark,spark)*47000.);
    gloss=.16;
  }
  if(m==17){
    base=vec3(.102,.074,.18)+vec3(.54,.44,.48)*smoothstep(.07,.223,local.z);
    float pool=pow(max(0.,dot(n,normalize(vec3(-.07,-.77,.61)))),3.);
    emission=vec3(.62,.32,1.)*(.058+.21*pool+.16*drive+.057*light);
    emission+=vec3(.89,.59,1.)*pow(max(0.,dot(r,vec3(-.14,-.95,.27))),8.);
  }
  if(m==18)emission=vec3(.79,.41,1.)*(1.+charge);
  vec3 col=base*diffuse+gloss*(.58*band+spec)*mix(base,vec3(1.),.66);
  col+=rim*(.16+.53*gloss)*mix(vec3(1.,.69,.54),vec3(.35,.44,.98),.5+.5*n.x);
  col+=vec3(.19,.064,.47)*max(0.,-n.y)*(.21+.22*light);
  if(m==2||m==13||m==14)col+=vec3(.75,.31,.69)*(.33+.39*light)*exp(-4.*length(local-vec3(-.54,.84,.15)));
  if(m==2||m==3||m==13||m==19||m==10||m==14){
    float wrap=pow(max(0.,dot(n,normalize(vec3(-.95,.34,-.10)))),2.);
    col+=vec3(1.,.69,.51)*wrap*.36;
    col+=vec3(.11,.15,.32)*pow(max(0.,dot(n,normalize(vec3(.16,.81,-.5)))),3.);
  }
  float access=clamp(exposure,0.,1.);
  if(m==9||m==17)access=mix(access,1.,.21+.25*drive);
  if(m==16)access=mix(access,1.,.76);
  col*=.19+.92*pow(access,1.14);
  vec3 edge=normalize(vec3(-.82,.52,-.29));
  col+=vec3(1.,.741,.565)*pow(max(0.,dot(n,edge)),6.)*(.085+.79*access);
  col+=vec3(.43,.48,1.)*pow(max(0.,dot(n,normalize(vec3(.68,.69,-.16)))),5.)*(.012+.34*access);
  if(m==13 || m==2 || m==6 || m==14){
    float spill=exp(-6.*length(local-vec3(-.585,.898,.052)));
    col+=vec3(.97,.65,.68)*spill*(.49+.38*light);
  }
  if(m==3){
    float creases=.039*sin(172.*local.y+8.*sin(local.x*12.)+5.*local.z);
    col=mix(col,vec3(.739,.631,.602),.51+creases)*(.68+.5*access);
    col*=.4+.84*smoothstep(.02,.155,local.z-.36*local.x);
  }
  if(m==13 && local.z>.18){
    float delt=length((local-vec3(.105,.935,.34))/vec3(.178,.163,.175));
    col*=.68+.39*smoothstep(1.02,1.26,delt)+.35*(1.-smoothstep(.96,1.,delt));
  }
  if(m==13||m==19||m==2||m==10||m==14||m==6){
    float left=pow(max(0.,dot(n,normalize(vec3(-.82,.41,.36)))),5.);
    col+=vec3(1.,.732,.511)*left*(.045+.25*access)*(m==19?.21:1.);
    float high=pow(max(0.,dot(n,normalize(vec3(-.71,.692,.099)))),11.);
    col+=vec3(.88,.68,.55)*high*access*(m==19?.24:.45);
  }
  if(m==13||m==2||m==6){
    float focus=exp(-5.*length(local-vec3(-.616,.845,.306)));
    col+=vec3(.92,.68,.42)*focus*.88*max(0.,n.y);
  }
  if(m==5)col+=vec3(.116,.008,.015);
  if(m==10||m==14){
    float weave=sin(1054.*p.x+391.*p.y)*sin(881.*p.y-428.*p.x);
    col*=.92+.055*weave+.16*(grain-.5);
  }
  if(m==19){
    col*=1.-.085*smoothstep(.09,.23,local.z);
    float lid=exp(-pow(abs(local.y-.071)*29.,2.))*smoothstep(.069,.105,abs(local.x))*smoothstep(.059,.106,local.z);
    col+=vec3(.115,.086,.118)*lid;
    col+=vec3(.128,.114,.11)*smoothstep(.068,.199,local.z)*(1.-smoothstep(-.09,-.047,local.y));
  }
  if(m==11){
    vec2 xy=mat2(.489,.872,-.872,.489)*local.xz;
    vec2 foot=(xy-vec2(-.74,.43))/vec2(.19,.29);
    vec2 knee=(xy-vec2(.07,.33))/vec2(.48,.247);
    col=vec3(.13,.12,.188)*(.53+.45*grain+.33*band);
    col*=1.-(.87-.57*drive)*max(exp(-dot(foot,foot)),exp(-dot(knee,knee)));
  }
  gl_FragColor=vec4(col+emission,1.);
}

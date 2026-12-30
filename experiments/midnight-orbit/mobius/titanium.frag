precision highp float;
varying vec3 N,P;
varying vec3 coord;
uniform float clock, pulse, light, drive;
float sat(float v) {return clamp(v,0.,1.);}
float hash(vec2 p){
  vec3 p3=fract(p.xyx*vec3(.1031,.11369,.13787));
  p3+=dot(p3,p3.yzx+19.19);
  return fract((p3.x+p3.y)*p3.z);
}
float band(float x, float a, float b){
  float w=max(.00001,fwidth(x)*.6);
  return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));
}
vec3 decks(float u,float v){
  vec2 grid=vec2(u*245.,v*3.);
  float cell=hash(floor(grid));
  float group=hash(vec2(floor(u*79.),1.));
  vec2 f=fract(grid);
  float pane=band(f.x,.12,.88)*band(f.y,.18,.74);
  float strut=band(fract(u*49.),.05,.94);
  float sweep=pow(.5+.5*cos(21.*u-3.5*clock),4.);
  float power=.37+.54*sweep+light*(.26+.84*sweep)+drive*.1;
  vec3 color=mix(vec3(.29,.055,.98),vec3(.96,.82,1.),cell*cell);
  float strip=band(v,.33,.38)+band(v,.77,.81);
  return vec3(.026,.01,.072)+vec3(.24,.04,.51)*(.28+.4*sweep)*power+
    (.18+.98*group)*strut*(.084*vec3(.52,.31,.8)+power*(.65*strip*vec3(.59,.24,1.)+
    pane*color*(.04+2.3*pow(cell,3.))));
}
void main(){
  float t=abs(coord.x), v=coord.y, a=abs(v);
  float s=sign(coord.x);
  vec3 eye=normalize(-P), n=normalize(N);
  if(dot(n,eye)<0.) n=-n;
  float fresnel=pow(1.-sat(dot(n,eye)),3.);
  vec3 r=reflect(-eye,n);
  // Broad softbox reflections over a dark, finely brushed anodized skin.
  float grain=hash(floor(vec2(t*11.,v*430.+sin(10.*t)*1.7)));
  float streak=hash(vec2(0.,floor(a*174.+sin(8.*t)*3.)));
  float line=r.y+.21*r.z+.18*sin(r.x*4.);
  float film=6.5*r.x+4.*r.z+3.*sin(14.*t)+1.8*a;
  vec3 oil=mix(vec3(.26,.055,.48),vec3(.024,.31,.285),.5+.5*sin(film));
  vec3 col=vec3(.022,.024,.044)+vec3(.081,.079,.11)*(.5+.5*r.y);
  col+=oil*(.08+.59*pow(.5+.5*cos(film*.61+2.6*r.y),3.));
  col+=vec3(.28,.24,.4)*pow(sat(dot(r,normalize(vec3(-.65,.45,.55)))),7.);
  col+=vec3(.41,.38,.57)*exp(-8.*abs(line-.42));
  col+=vec3(.52,.49,.69)*exp(-14.*abs(line+.48+.25*r.x));
  col+=vec3(.22,.07,.42)*exp(-9.*abs(r.x-.88));
  col+=vec3(.26,.24,.36)*fresnel;
  col+=vec3(.9,.92,1.)*pow(sat(dot(r,normalize(vec3(.33,.72,.6)))),29.);
  col*=.69+.22*grain+.15*streak;
  col+=vec3(.63,.64,.68)*exp(-30.*abs(line-.47));
  col+=vec3(.04,.29,.25)*pow(.5+.5*sin(21.*t+5.*v*mix(1.,s,smoothstep(.86,1.,t))+r.x*4.),5.)*(.64+.28*streak);
  col+=vec3(.78,.75,.94)*pow(sat(dot(r,normalize(vec3(-.86,.02,.4)))),32.);
  col+=vec3(.52,.51,.74)*exp(-19.*abs(r.y+.9*r.x-.1));
  col+=vec3(.38,.36,.49)*exp(-11.*abs(line-.05-.47*r.x));
  col+=vec3(.24,.2,.27)*exp(-10.*abs(r.x+.22))*smoothstep(.27,1.,r.y);
  float groove = .10+.88*sin(10.*t+.7);
  float cut = abs(v-groove);
  float trim = smoothstep(.18,.27,t)*(1.-smoothstep(.7,.94,t));
  col*=1.-.75*band(cut,-.1,.012)*trim;
  col+=vec3(.45,.34,.62)*band(cut,.012,.02)*trim;
  // The bridge is recessed into the leading face.
  float by=(v+1.)*.52;
  float bx=(t-.142-.091*by*by)/.045;
  float visor=bx*bx+pow(by,3.5)*1.52;
  vec3 glass=decks(by*.38, .5+.45*bx)*.63 + .08*col;
  glass+=vec3(.18,.11,.26)*exp(-20.*abs(bx+.68));
  if (coord.z>.5) {
    col=mix(col,vec3(.023,.017,.054),1.-smoothstep(1.,1.07,visor));
    col+=vec3(.62,.6,.84)*band(visor,1.,1.04);
    col=mix(col,glass,1.-smoothstep(.78,.82,visor));
  }
  float edgeMask = v>0.?1.:smoothstep(.275,.34,t);
  float gallery = smoothstep(.971,.984,a)*edgeMask;
  float rail=1.-abs(coord.z);
  col=mix(col,decks(coord.x,(1.-a)/.02)*(.54+.48*rail),gallery);
  float slot=.22+.54*sin(12.*t+3.6);
  float aperture=smoothstep(.51,.78,t)*(1.-smoothstep(.78,.947,t));
  float reveal=band(abs(v-slot),-.2,.145*aperture)*smoothstep(.01,.13,aperture);
  col+=vec3(.33,.27,.44)*band(abs(v-slot)-.145*aperture,.011,.026)*aperture;
  col=mix(col,.74*decks(coord.x,(v-slot)*4.+.5),reveal*smoothstep(.44,.83,t)*.96);
  col+=vec3(.18,.024,.44)*light*exp(-36.*abs(a-.985))*edgeMask;
  float bays=sin(16.*t-.6)+.28*sin(43.*t);
  col=mix(col,.4*col+vec3(.034,.023,.06),gallery*(1.-smoothstep(-.8,-.38,bays)));
  float inset=abs(v-.16-.46*sin(24.*t+.24));
  float tongue=smoothstep(.207,.303,t)*(1.-smoothstep(.303,.38,t));
  col=mix(col,.78*decks(t,(v+.2)*3.),band(inset,-.1,.095*tongue)*smoothstep(.0,.2,tongue));
  // A single trip around both lips, including the return along the inner aperture.
  float path = (v>0. ? coord.x : 1.72+s*(t-.28))/3.44;
  float wave = .5+.5*cos(6.2831853*(path-pulse));
  float energy=.68+.16*light+drive*.4+1.8*pow(wave,18.);
  float d=abs(a-.958);
  float lime=band(a,.949,.967)+.38*exp(-80.*d);
  float ridge=mix(coord.z,coord.z*s,smoothstep(.38,.82,t));
  float lineMask=edgeMask*(1.-smoothstep(.23,.82,-ridge));
  lineMask*=.14+.86*smoothstep(-.34,.44,bays+drive*1.56+pow(wave,12.));
  col+=vec3(.29,.52,.14)*pow(wave,17.)*exp(-25.*d)*edgeMask;
  col=mix(col,vec3(.81,1.,.3)*energy,lineMask*min(1.,lime));
  col+=vec3(.38,.51,.08)*drive*exp(-42.*d)*edgeMask;
  col+=vec3(.86,1.,.55)*pow(wave,135.)*exp(-43.*d)*edgeMask;
  gl_FragColor=vec4(col,1.);
}

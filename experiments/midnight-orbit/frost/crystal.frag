precision highp float;
varying vec3 N,V,local,edge,surface;
varying float metal;
uniform float time,off,pulse,glint;
uniform vec3 canopyTint,jetTint;
uniform sampler2D grain;
float hash(vec2 p){return texture2D(grain,p/256.).x;}
float clouds(vec2 p){
  return .54*hash(p)+.26*hash(p*2.51)+.13*hash(p*6.32)+.07*hash(p*15.9);
}
// Distance to a boundary of the two nearest fracture cells.
float cracks(vec2 p){
  vec2 cell=floor(p);
  vec2 f=fract(p);
  float a=5.,b=5.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
    vec2 g=vec2(float(x),float(y));
    vec2 q=g+.13+.74*texture2D(grain,(cell+g+.5)/256.).xy-f;
    float r=dot(q,q);
    b=min(b,max(a,r));a=min(a,r);
  }
  return sqrt(b)-sqrt(a);
}
float shine(float a,float w){return exp(-abs(a)*w);}
void main(){
  vec3 n=normalize(N);
  if(n.z<0.) n=-n;
  vec3 r=reflect(vec3(0.,0.,-1.),n);
  float rim=pow(1.-abs(n.z),2.);
  float light=dot(n,normalize(vec3(.22,.84,.48)));
  float strip=shine(r.y+.3*r.x-.43,12.)+.51*shine(r.y-.23*r.x+.46,25.);
  float gloss=strip+pow(max(.0,dot(r,normalize(vec3(-.7,.52,.55)))),26.);
  if(metal>7.5){
    // Clear blue core, silver edges and fine horizontal growth ripples.
    vec3 tint=vec3(.42,.79,1.);
    float band=sin(local.y*268.+local.x*19.+local.z*13.);
    float fluting=shine(r.x+.33+.048*band,9.)+.74*shine(r.x-.67,14.);
    float sparkle=pow(max(0.,dot(r,normalize(vec3(-.45,.61,.61)))),16.);
    vec3 c=mix(vec3(.035,.135,.35),tint,.39+.22*light+.08*band+.11*r.y);
    c+=vec3(.79,.96,1.)*(rim+.61*fluting+sparkle+.43*gloss);
    if(metal>8.5)c+=tint*(.29+.63*max(0.,-n.y));
    gl_FragColor=vec4(c,1.);
    return;
  }
  float peak=min(edge.x,min(edge.y,edge.z));
  float line=1.-smoothstep(.0,max(fwidth(peak)*.86,.0001),peak);
  vec3 major=abs(surface);
  vec2 st=major.y>major.x&&major.y>major.z?local.xz:major.x>major.z?local.zy:local.xy;
  if(metal==3.)st=local.xz;
  vec2 uv=st*8.2;
  float flow=clouds(uv*1.65+r.xy*.45);
  float frost=clouds(uv*4.6+flow*4.);
  float vein=cracks(uv*.65+.16*frost);
  float crack=shine(vein,68.)+.25*shine(vein,19.);
  float dust=hash(st*427.);
  float wave=.5+.5*sin(2.6*time+local.z*3.);
  vec3 sky=vec3(.26,.68,1.);
  vec3 pearl=vec3(.79,.91,1.);
  vec3 gold=vec3(1.,.66,.26);
  vec3 c;
  if(metal<1.5){
    // Two densities of frozen crystal, with deeper blue beneath the polished shell.
    float l=.445+.24*light+.175*n.x+.08*n.z;
    float grainLight=.31*(frost-.48)+.31*(flow-.5)+.04*(dust-.5);
    float u=clamp(l+grainLight+.16*rim,0.,1.);
    if(metal>.5)u*=.67;
    c=mix(vec3(.025,.073,.21),vec3(.47,.696,.989),smoothstep(.04,.69,u));
    c=mix(c,vec3(.90,.946,1.),smoothstep(.56,.97,u));
    c+=vec3(.47,.84,1.)*(.29*crack*(.16+frost)+.47*rim+.31*gloss);
    c+=pearl*(.067*line+.52*pow(frost,4.));
    c+=vec3(.13,.026,.084)*max(.0,-n.x);
  }else if(metal<3.5){
    c=mix(vec3(.009,.019,.053),vec3(.11,.199,.373),.25+.52*light+.23*n.x);
    c+=sky*(.11*crack+.23*rim+.03*frost);
    c+=vec3(.58,.71,.99)*(.35*gloss+.08*line);
    if(metal>2.5){
      c*=.51;
      c+=vec3(.35,.63,1.)*(.59*shine(r.y+.27*r.x-.04,30.)+.53*shine(r.x-.35,68.));
      c+=sky*pow(dust,34.)*.34+pearl*.074*shine(fract(local.z*4.+.32)-.5,76.);
      c+=sky*(.075*crack+.3*rim);
      c=mix(c,canopyTint*(.28+.24*light+.16*gloss),.47);
      c+=vec3(.46,.8,1.)*(.68*shine(r.y+.3*r.x-.43,64.)+.3*shine(r.x+.68,92.));
    }
  }else if(metal<4.5){
    c=mix(vec3(.17,.066,.024),gold,.5+.45*light)+vec3(1.,.91,.6)*(.69*gloss+.33*rim);
  }else if(metal<5.5){
    c=vec3(1.,.68,.25)+vec3(.2,.25,.47)*(.44+.42*wave+.3*n.y);
  }else if(metal<6.5){
    c=(vec3(.105,.652,1.)+vec3(.27,.26,0.)*(wave+.17))*jetTint;
  }else{
    c=vec3(.043,.075,.14)+pearl*(.41*gloss+.18*light+.12*rim);
  }
  c+=pearl*(pulse+.31*shine(local.z+.45*local.x-glint,8.));
  c=mix(c,vec3(.055,.08,.14)+c*.24,off);
  gl_FragColor=vec4(c,1.);
}

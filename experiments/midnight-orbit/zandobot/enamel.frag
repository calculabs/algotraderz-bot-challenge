precision highp float;
varying vec3 obj,N,P;
varying float paintId;
uniform float time,finish;
float sat(float a){return clamp(a,0.,1.);}
float bar(float a,float k){return exp(-abs(a)*k);}
vec3 pigment(float x){return mix(vec3(.042,1.,.876),vec3(1.,.105,.446),smoothstep(-.1,.1,x));}
vec3 source(vec3 dir,vec3 pos,float expn){
  float q=sat(dot(dir,normalize(pos)));
  return vec3(pow(q,expn));
}
float hash(vec2 p){
  vec3 k=fract(p.xyx*vec3(.1031,.103,.0973));
  k+=dot(k,k.yzx+33.33);
  return fract((k.x+k.y)*k.z);
}
// Chopped fiber bundles faceted in object space. Each bundle has a distinct
// grain direction and responds to the changing reflection vector.
float fibers(vec2 q,vec3 r){
  vec2 cell=floor(q), f=fract(q);
  float closest=8.,sampleValue=0.;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    vec2 offset=vec2(float(i),float(j)),key=cell+offset;
    vec2 d=f-offset-vec2(hash(key),hash(key+17.2));
    float a=hash(key+4.3)*6.283;
    vec2 axis=vec2(cos(a),sin(a));
    float across=dot(d,axis),along=dot(d,vec2(-axis.y,axis.x));
    float dist=abs(across)*1.7+abs(along)*.55;
    if(dist<closest){
      closest=dist;
      float glint=pow(abs(dot(axis,r.xy)),4.);
      sampleValue=(.25+.75*hash(key+81.3))*(.46+.54*glint)*(.84+.16*sin(across*48.));
    }
  }
  return sampleValue;
}
vec3 film(float phase){
  return .52+.48*cos(phase+vec3(0.,2.06,4.1));
}
void main(){
  vec3 n=normalize(N),v=normalize(-P);
  if(dot(n,v)<0.)n=-n;
  float zone=floor((paintId+.5)/20.);
  float id=floor(paintId+.5)-20.*zone;
  float nv=sat(dot(n,v)),rim=pow(1.-nv,3.1);
  vec3 r=reflect(-v,n);
  vec3 neon=pigment(obj.x);
  float wave=.86+.14*sin(3.*time+obj.x*6.);
  if(id==6.){gl_FragColor=vec4(neon*1.27+vec3(.33,.27,.37)*wave,1.);return;}

  vec3 paint=vec3(.037,.053,.109);
  float spec=.365;
  if(id==1.){paint=vec3(.054,.103,.235);spec=.57;}
  if(id==2.){paint=vec3(.22,.264,.334);spec=.84;}
  if(id==3.){paint=vec3(.707,.47,.285);spec=.68;}
  if(id==4.){paint=vec3(.008,.013,.022);spec=.06;}
  if(id==8.){paint=vec3(.095,.124,.18);spec=.74;}
  if(id==13.){paint=vec3(.125,.146,.205);spec=.56;}
  float s=r.y-.21*r.x;
  vec3 cool=vec3(.49,.69,1.), warm=vec3(1.,.673,.51);
  vec3 env=vec3(.018,.027,.049);
  env+=cool*(.33*bar(s-.72,6.)+.73*bar(s-.72,74.))*(.67+.33*r.z);
  env+=warm*(.12*bar(s-.078,14.)+.75*bar(s-.078,185.));
  env+=cool*bar(s+.52,34.)*.165;
  env+=vec3(.6,.76,1.)*(.99*source(r,vec3(-.54,.72,.45),44.)+1.24*source(r,vec3(-.54,.72,.45),750.));
  env+=warm*(.77*source(r,vec3(.46,.97,-.5),77.)+1.84*source(r,vec3(.46,.97,-.5),680.));
  env+=vec3(.08,.92,1.)*source(r,vec3(-1.,.19,-.42),21.)*.81;
  env+=vec3(.99,.245,.496)*source(r,vec3(1.,.16,-.5),26.)*.95;
  env+=neon*(.9*bar(r.y-.1,48.)+.2*bar(r.y-.1,7.))*smoothstep(.4,1.,abs(r.x));
  vec3 c=paint*(.35+.46*sat(n.y)+.25*sat(n.z)) + env*(spec+.52*rim);
  c+=vec3(.075,.102,.164)*sat(-n.y)*(.5+spec);
  c+=rim*(.25*cool+.4*neon)*spec;
  c+=.4*rim*bar(r.y-.52,5.)*vec3(.89,.94,1.);
  if (id<2.) {
    float strip=abs(r.y-.75+.29*r.x+.05*obj.z);
    c+=cool*(.52*bar(strip,55.)+.55*bar(strip,200.))*sat(.34+r.z);
    c+=warm*(.33*bar(r.y-.012+.18*r.x,109.))*sat(1.-r.z);
    c+=vec3(.57,.71,1.)*.86*pow(sat(dot(r,normalize(vec3(-.68,.42,.66)))),249.);
    c*=1.-.31*smoothstep(.42,.85,r.y)*smoothstep(.0,.9,n.y);
  }
  if(id==1.){
    c+=vec3(.55,.71,.98)*.35*bar(r.x+.31*r.y-.13,21.)*sat(n.y);
    c+=warm*.45*bar(r.y+.26*r.x-.72,118.)*sat(n.y);
  }
  if(id==8.&&obj.z< -1.36)c+=neon*(.09+.21*sat(n.y));
  if(id==11.){
    // Smoked canopy with a curved, view-dependent planetary limb.
    float limb=r.y+.24+.35*r.x*r.x-.13*r.x;
    vec3 a=mix(vec3(.015,.021,.054),vec3(.058,.091,.151),sat(n.y));
    vec3 haze=mix(vec3(.34,.64,1.),vec3(.92,.47,1.),smoothstep(-.6,.6,r.x));
    a+=haze*(.38*bar(limb,83.)+.19*bar(limb,9.));
    a+=cool*.12*bar(r.y-.46-r.x*.31,13.);
    a+=env*.65+rim*vec3(.14,.24,.34)+neon*.11*pow(1.-nv,2.);
    gl_FragColor=vec4(a,1.);return;
  }
  // 0 original, 1 Signature, 2 titanium, 3 oil slick, 4 carbon, 5 mercury.
  // Glass, lights, turbine interiors and hardware retain their original finish.
  if(finish>0. && (id<2. || zone>0.)){
    vec2 uv=vec2(obj.x+.47*obj.y,obj.z-.83*obj.y);
    float incidence=sat(1.-nv);
    float lightLevel=.34+.42*sat(n.y)+.25*sat(n.z);
    vec3 bands=film(4.6+7.8*incidence+1.12*r.x+.48*r.y+.31*obj.z);
    vec3 spectral=mix(vec3(.18,.22,.63),vec3(.78,.23,.72),bands.r);
    spectral=mix(spectral,vec3(.035,.86,.83),bands.g);
    // Softbox reflections move across the long panels as the hull banks.
    float ribbon=r.y+.22*r.x+.06*obj.z;
    float edgeLight=bar(ribbon-.82,19.)+.61*bar(ribbon-.83,105.);
    float kicker=bar(r.y-.37*r.x-.52,12.)+.44*bar(r.y-.37*r.x-.52,68.);
    vec3 clearcoat=vec3(.72,.84,1.)*edgeLight+vec3(1.,.81,.7)*kicker*.63;
    if(finish==4. || (finish==1. && zone==1.)){
      float flecks=fibers(uv*vec2(14.,9.),r);
      vec3 graphite=mix(vec3(.026,.032,.048),vec3(.42,.48,.54),flecks);
      c=graphite*lightLevel+env*(.23+.42*rim)+rim*cool*.14+clearcoat*.25;
    }else if(finish==1. && zone==2.){
      c=vec3(.008,.006,.021)+env*1.14+rim*vec3(.29,.32,.46);
      c+=vec3(.48,.56,.78)*bar(s+.29,12.);
    }else if(finish<=2.){
      // Longitudinal brushing under a broad satin highlight.
      float grain=hash(floor(uv*vec2(570.,5.)))-.5;
      float sheen=bar(s-.54,3.5)+.59*bar(s+.43,4.);
      vec3 metal=vec3(.065,.078,.104)*lightLevel*(.87+id*.4);
      metal+=vec3(.65,.71,.79)*(sheen*.135+grain*(.024+.028*sheen));
      c=metal+env*.51+rim*cool*.21+clearcoat*.32;
      if(finish==1.) c+=spectral*(.034+.115*sheen+.19*rim+.028*id+.064*edgeLight);
    }else if(finish==3.){
      c=spectral*(.1+.38*lightLevel+.1*id+.18*sin(s*6.+obj.z*.62))+env*.71+cool*.24*rim+clearcoat*.41;
      c+=.27*bands*bar(s-.37,5.);
    }else{
      // Mirror chrome with a dark equator and a bright reflected sky.
      float horizon=r.y+.14*r.x+.12*sin(4.*r.x+1.8*r.z);
      vec3 chrome=mix(vec3(.034,.048,.095),vec3(.78,.87,.98),smoothstep(-.04,.065,horizon));
      chrome*=.27+.61*bar(horizon-.13,2.)+.28*bar(ribbon-.52,8.);
      chrome+=vec3(.23,.33,.56)*bar(horizon-.03,19.);
      chrome+=vec3(.67,.79,1.)*bar(ribbon-.44,55.);
      chrome+=vec3(.63,.71,.85)*bar(horizon+.41,5.);
      c=chrome+env*.87+rim*cool*.15+clearcoat*.78;
    }
  }
  gl_FragColor=vec4(c,1.);
}

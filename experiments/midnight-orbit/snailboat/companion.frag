precision highp float;
varying vec3 N,local,P;
varying vec2 param;
uniform vec3 motion;
uniform vec2 emergence;
uniform vec3 ink,neon,shine;
float gleam(float x,float w){return exp(-x*x/(w*w));}
void main(){
  int m=int(param.x+.5);
  float u=param.y, t=motion.x;
  vec3 n=normalize(N),v=normalize(-P);
  float rim=pow(max(0.,1.-abs(dot(n,v))),1.7);
  vec3 r=reflect(-v,n);
  float gleamTop=gleam(r.y+.34*r.x-.56,.115);
  float ribbon=sin(8.*local.y+3.*local.x+1.9*sin(3.*local.z+1.2*t)-2.*t);
  vec3 c=ink+neon*(.39+.09*ribbon+.22*r.y)+shine*(.71*rim+.21*gleamTop);
  float alpha=.74+.24*rim;
  if(m==3){
    float seam=min(u,1.-u);
    float band=6.283185*u-.8*t+.22*ribbon;
    c=ink+neon*(.22+.19*cos(band)+.095*cos(3.*band));
    c+=shine*(.84*gleam(seam,.037)+.15*gleam(seam-.082,.024)+.87*rim+.24*gleamTop);
    c+=neon*(.63*gleam(seam,.13)+.22*gleam(sin(2.*band),.15));
    alpha=.61+.37*rim+.35*gleam(seam,.065);
  }else if(m==8||m==14){
    c*=.62+.31*smoothstep(-.2,.2,cos(u*23.2));
    c+=neon*.45*rim;
  }else if(m==9||m==11){
    c=neon*.74+shine*(.36+rim+.26*gleamTop);
    alpha=.96;
  }else if(m==10||m==13){
    c=ink*.22+shine*gleamTop*.24;
    alpha=1.;
  }else if(m==12){
    c=ink*.44+neon*.13+shine*(.75*gleam(r.y+.39*r.x-.28,.13)+.56*gleam(u-.93,.079));
    c+=shine*.83*gleam(u-.63,.063)+neon*.22*gleam(u-.53,.15);
    alpha=.99;
  }else if(m==15){
    alpha*=.72*(1.-smoothstep(.58,1.,u));
    c+=neon*.22*gleam(ribbon-.8,.14);
  }
  // The luminous spiral resolves first, followed by the face and flowing tail.
  if(emergence.y<1.){
    float reach=length(local-vec3(.61,.64,0.));
    float edge=emergence.y-.105-.058*reach;
    float reveal=smoothstep(-.09,.25,edge);
    if(reveal<.005) discard;
    c+=shine*.63*gleam(edge-.12,.105);
    alpha*=reveal;
  }
  gl_FragColor=vec4(c,alpha);
}

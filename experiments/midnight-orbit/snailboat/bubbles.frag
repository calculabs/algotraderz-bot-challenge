precision highp float;
uniform vec2 duet;
uniform vec3 halo;
varying float seedBubble;
varying vec2 disc;
varying float opacity;
void main(){
  float d=length(disc);
  if(seedBubble>0.){
    // Thin film, a grazing reflection and a pinpoint of light on the curved surface.
    float r=d/.8;
    float rim=1.-smoothstep(.009,.063,abs(1.-r));
    float inside=1.-smoothstep(.97,1.02,r);
    float depth=sqrt(max(0.,1.-r*r));
    vec3 n=vec3(disc/.8,depth);
    float gleam=max(0.,dot(n,normalize(vec3(-.45,.69,.56))));
    float glint=pow(gleam,128.)+.58*pow(gleam,16.);
    float thin=depth*6.+3.2*n.y+1.3*sin(3.*n.x+n.y);
    vec3 film=.54+.46*cos(vec3(0.,2.1,4.2)+thin+duet.x);
    vec3 color=mix(halo,film,.48)+rim*.38+glint;
    float sheen=.16+.38*pow(r,3.)+.22*film.b;
    gl_FragColor=vec4(color,opacity*(.64*rim+inside*(sheen+glint)));
    return;
  }
  if(opacity<0.){
    gl_FragColor=vec4(halo,-opacity*.32*(1.-smoothstep(.04,1.,d)));
    return;
  }
  vec3 film=.64+.36*cos(vec3(0.,2.1,4.2)+5.*disc.x+4.*disc.y+duet.x);
  float rim=1.-smoothstep(.026,.21,abs(d-.76));
  float spot=1.-smoothstep(.05,.29,length(disc-vec2(-.34,.42)));
  gl_FragColor=vec4(film+spot,opacity*(rim+.14*(1.-smoothstep(.25,.8,d))+spot));
}

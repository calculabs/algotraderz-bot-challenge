uniform vec3 liquidTint,glassTint,exhaustTint;
varying vec3 N,P,obj;
varying float material;
uniform float time;

// A cool sky, a thin apricot horizon and light reflected from below.
vec3 sky(vec3 d){
  float y=d.y+.095*sin(3.*d.x+1.7*d.z);
  vec3 c=mix(vec3(.038,.022,.117),vec3(.313,.29,.657),smoothstep(.18,.96,y));
  c+=vec3(.36,.088,.21)*exp(-4.6*abs(y+.14));
  c+=vec3(1.,.48,.16)*exp(-16.*abs(y+.1));
  c+=vec3(1.,.795,.49)*exp(-84.*abs(y+.108));
  c+=vec3(.63,.82,1.)*exp(-39.*abs(y-.55+.2*d.x));
  c+=vec3(.96,.465,.58)*exp(-33.*abs(y+.72-.21*d.z));
  return c;
}

void main(){
  vec3 eye=normalize(-P);
  vec3 n=normalize(N);
  if(dot(n,eye)<0.)n=-n;
  float paintId=abs(material);
  bool canopy=paintId>2.5&&paintId<3.5;
  float x=abs(obj.x);
  float t=obj.z+time*.83;
  // Cross-ripples on the surface break the horizon into flowing highlights.
  float a=11.*t-5.*x+2.2*sin(5.*obj.x+2.*obj.z+time*1.5);
  float b=15.*obj.x+6.*t+1.3*sin(11.*obj.y+3.*obj.z+time*2.);
  vec3 ripple=vec3(sin(b+.63*sin(a)),cos(a),sin(a+b*.42));
  n=normalize(n+(canopy?.023:.065)*ripple);
  float facing=clamp(dot(n,eye),0.,1.);
  float rim=pow(1.-facing,2.7);
  vec3 r=reflect(-eye,n);
  vec3 through=refract(-eye,n,1./1.333);
  // Light bends at the second interface and focuses into fine moving caustics.
  vec3 internal=normalize(through-.59*n+.09*ripple);
  float flow=9.*x+2.*t+2.13*internal.x+1.4*sin(3.9*t+2.6*obj.x+internal.y*2.);
  float caustic=abs(sin(flow+1.1*sin(b*.47+internal.z*3.))+.56*cos(a*.45+internal.y));
  vec3 depth=mix(vec3(.048,.05,.184),vec3(.862,.249,.356),.5+.5*sin(flow));
  vec3 c=.64*sky(r)+.34*sky(internal)+depth*.49;
  c+=vec3(.95,.64,.29)*exp(-11.*caustic)*(.46+.31*sin(b));
  c+=vec3(.54,.651,.975)*rim;
  if(paintId>4.5){
    c=vec3(.142,.086,.292)+.8*sky(r)+vec3(.98,.685,.39)*rim;
    c+=vec3(1.,.862,.723)*smoothstep(.38,.95,-r.y);
  }else if(canopy){
    c=vec3(.028,.024,.105)+.44*sky(r)+vec3(.48,.312,.715)*exp(-48.*abs(r.x-.53))*smoothstep(-.26,.48,r.y)+vec3(.58,.383,.715)*rim;
  }else if(paintId>1.5&&paintId<2.5){
    c=mix(vec3(.997,.417,.254),vec3(1.,.974,.75),.56+.44*sin(a*.58));
  }else if(paintId>.5&&paintId<1.5){
    c=mix(vec3(.973,.416,.242),vec3(1.,.949,.762),.49+.45*r.y+.29*rim);
  }
  c+=vec3(.878,.92,1.)*pow(clamp(dot(r,normalize(vec3(-.74,.78,.35))),0.,1.),31.);
  c+=vec3(.89,.364,.103)*exp(-2.63*length(obj-vec3(0.,-.095,2.41)));
  c=tint(c,material<0.?exhaustTint:(canopy?glassTint:liquidTint));
  gl_FragColor=vec4(clamp(c,0.,1.),canopy?.97:.88+.12*rim);
}

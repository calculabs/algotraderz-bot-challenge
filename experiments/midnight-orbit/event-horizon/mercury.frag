varying vec3 N,P,obj;
varying float id,bevel;
float band(float x,float k){return exp(-abs(x)*k);}
float sat(float x){return clamp(x,0.,1.);}
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 studio(vec3 r, vec3 hue){
  float horizon=r.y-.16*r.x+.092*sin(4.5*r.x+1.45*r.z);
  float light=horizon+.32;
  vec3 sky=vec3(.014,.024,.066)+vec3(.116,.149,.236)*smoothstep(-.18,.33,horizon);
  sky*=.88-.58*smoothstep(.29,.82,horizon);
  sky+=vec3(.44,.64,1.)*(.86*band(horizon-.16,18.)+.56*band(horizon-.165,90.));
  sky+=vec3(.88,.77,1.)*band(r.y+.35*r.x-.69,38.)*.76;
  sky+=vec3(.34,.46,.85)*band(r.y+.37*r.x+.58,15.);
  sky+=hue*(.57*band(light,33.)+.26*band(light,6.)+.3*band(horizon-.07,20.));
  sky+=vec3(.84,.91,1.)*pow(sat(dot(r,normalize(vec3(-.63,.73,.45)))),85.);
  return sky;
}
void main(){
  vec3 v=normalize(-P),n=normalize(N);
  if(dot(n,v)<0.)n=-n;
  vec3 hue=sideColor(obj.x);
  float x=abs(obj.x);
  float matId=mod(floor(id+.5),20.);
  bool crestZ=id>39.;
  float t=obj.z*3.3+time*2.11-2.5*x;
  float vein=sin(5.24*x+1.6*t+sin(3.2*obj.y+1.48*t))+sin(t)*.68;
  if(matId==6.){gl_FragColor=vec4(hue*1.14+vec3(.4,.38,.47)*(.73+.27*sin(t)),1.);return;}
  if(matId<2.||matId==13.||id>19.){
    float a=7.6*x+1.8*t+1.55*sin(1.24*t+4.7*obj.y);
    vec3 ripple=vec3(sin(a+vein),cos(t+vein*2.),sin(t*2.9-1.97*vein));
    n=normalize(n+(crestZ?.021:.045+.058*smoothstep(1.3,2.6,x))*ripple);
  }
  vec3 r=reflect(-v,n);
  float facing=sat(dot(n,v)), rim=pow(1.-facing,2.65);
  vec3 env=studio(r,hue);
  vec3 c=vec3(.009,.012,.036)+env*(.79+.31*rim);
  vec3 interference=.5+.5*cos(8.4*facing+2.4*r.x+vein+vec3(0.,2.08,4.16));
  c+=interference*vec3(.14,.082,.18)*(.4+rim+.32*vein);
  c+=hue*(.084*band(vein,8.)+.24*rim);
  if(matId==4.)c=env*.13;
  if(matId==2.||matId==3.)c=env*1.28+vec3(.13,.16,.21)+.21*hue;
  if(matId==8.)c=env*.8+hue*(.075+.2*rim);
  if(matId==11.){
    float arc=r.y+.25*r.x*r.x-.12*r.x+.14;
    c=vec3(.008,.013,.046)+env*.33+vec3(.055,.092,.22)*sat(n.y);
    c+=mix(vec3(.07,.9,1.),vec3(1.,.16,.63),smoothstep(-.5,.52,r.x))*
      (.81*band(arc,95.)+.18*band(arc,11.)+.32*rim);
  }
  if(crestZ){
    float dissolve=rupture(obj);
    if(dissolve>hash(floor(obj.xz*165.)))discard;
    c=vec3(.009,.006,.031)+env*.42+rim*.28;
    c+=hue*(.096+.65*bevel+.48*rim+1.7*sin(3.14159*dissolve));
  } else {
    float shoulder=smoothstep(.97,2.42,x);
    c+=hue*shoulder*(.079+.32*band(vein,9.)+.23*rim);
    // Twin pools of light beneath the floating insignia.
    c+=hue*.24*exp(-3.1*length((obj-vec3(0.,.46,-1.23))*vec3(1.,2.,1.5)));
  }
  gl_FragColor=vec4(c,1.);
}

precision highp float;
uniform vec3 basePaint,accent,glass,belly,lightColor,jetColor,trim;
uniform float pulse,glint,wins,brushed,off,exhibit;
varying vec3 N,P,obj;
varying float paintId;
float sat(float t){return clamp(t,0.,1.);}
vec3 film(vec3 x){return pow(clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.),vec3(.4545));}
vec3 fresnel(vec3 f0,float u){return f0+(1.-f0)*pow(1.-sat(u),5.);}
vec3 lamp(vec3 n,vec3 v,vec3 l,vec3 energy,vec3 color,float rough,float metal){
 float ndl=sat(dot(n,l)),ndv=max(.001,dot(n,v));
 vec3 h=normalize(l+v);
 float nh=sat(dot(n,h)),a=rough*rough,a2=a*a;
 float den=nh*nh*(a2-1.)+1.,D=a2/(3.14159*den*den);
 float k=(rough+1.)*(rough+1.)*.125;
 float mask=.25/(mix(ndl,1.,k)*mix(ndv,1.,k));
 vec3 F=fresnel(mix(vec3(.04),color,metal),dot(v,h));
 return energy*ndl*((1.-F)*color*(1.-metal)*.31831+F*D*mask);
}
void main(){
 float id=floor(paintId+.5);
 vec3 tint=basePaint; float metal=.61,rough=.256,coat=.59;
 if(id==1.){tint=accent;metal=.46;rough=.23;coat=.55;}
 if(id==2.){tint=glass;rough=.115;metal=.52;coat=1.;}
 if(id==3.||id==4.){vec3 e=id==3.?pow(lightColor,vec3(.39))*1.17:jetColor/max(jetColor.r,max(jetColor.g,jetColor.b));gl_FragColor=vec4(mix(e,vec3(.065,.086,.14),off),1.);return;}
 if(id==5.||id==10.){
  tint=belly*(id==10.?.38:1.);metal=.58;rough=.39;
  if(brushed>.5)tint*=.9+.1*sin(2700.*obj.x+sin(obj.x*711.));
 }
 if(id==6.){tint=vec3(.008,.015,.032);rough=.32;}
 if(id==7.){tint=trim;metal=.82;rough=.235;}
 if(id==8.){tint=vec3(.091,.144,.238);rough=.34;}
 if(id==9.){
  if(floor((obj.z+.91)/.086+.5)>=wins)discard;
  tint=vec3(1.,.46,.052);rough=.22;
 }
 vec3 n=normalize(N),v=mix(normalize(-P),vec3(0.,0.,1.),exhibit);
 float nv=sat(dot(n,v)),rim=pow(1.-nv,3.);
 vec3 r=reflect(-v,n);
 vec3 env=mix(vec3(.09,.29,.76),vec3(.12,.16,.28),smoothstep(-.8,.15,r.y));
 env=mix(env,vec3(.5,.61,.92),smoothstep(.04,1.,r.y));
 float stripe=abs(r.y-.45-.13*r.x);
 env+=vec3(1.8,2.65,4.)*exp(-stripe*(19.-rough*24.));
 env+=vec3(.32,.56,1.)*2.6*exp(-abs(r.y+.47-.07*r.x)*37.);
 env+=vec3(1.,.28,.58)*2.4*pow(sat(dot(r,normalize(vec3(-1.,.04,-.45)))),12.);
 env+=vec3(.57,.43,1.)*1.7*pow(sat(dot(r,normalize(vec3(.55,.52,-1.)))),13.);
 vec3 light=lamp(n,v,normalize(vec3(.53,.55,-.68)),vec3(3.,4.,6.1),tint,rough,metal)
   +lamp(n,v,normalize(vec3(-.87,.25,-.46)),vec3(5.,1.9,3.4),tint,rough,metal)
   +lamp(n,v,normalize(vec3(-.3,.79,.4)),vec3(2.2,2.72,3.55),tint,rough,metal);
 light+=tint*mix(vec3(.17,.32,.72),vec3(.59,.71,1.),n.y*.5+.5)*(.69-metal*.33);
 light+=env*(fresnel(mix(vec3(.04),tint,metal),nv)*.48+coat*.012);
 light+=rim*mix(vec3(.43,.12,.47),vec3(.13,.5,1.),.5+.5*n.x)*.49;
 light*=mix(vec3(.48,.51,.59),vec3(.96),smoothstep(.014,.32,max(tint.r,max(tint.b,tint.g))));
 light+=jetColor*pulse*.84;
 if(abs(glint)<3.){
  float u=abs(obj.x+.45*obj.z-glint);
  light+=vec3(1.,.54,.12)*(.14+rim+.28*coat)*(.84*exp(-u*18.)+.19*exp(-u*3.));
 }
 gl_FragColor=vec4(film(light),1.);
}

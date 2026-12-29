precision highp float;
varying vec3 N,V,local,edge,surface;
varying float metal;
uniform sampler2D grain,insignia;
uniform vec3 jetTint,canopyTint;
uniform float time,off,pulse,glint,surge;

const vec3 ice=vec3(.26,.57,1.);
const vec3 snow=vec3(.82,.95,1.);
const vec3 sun=vec3(1.,.535,.115);

float streak(float x,float f){return exp(-abs(x)*f);}
float noise(vec2 p){return texture2D(grain,p/256.).x;}
// Two nearest inclusions give a fine vein and a different tint per frozen facet.
vec2 fissure(vec2 p){
 vec2 cell=floor(p),f=fract(p);
 float a=8.,b=8.,seed=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
   vec2 g=vec2(float(x),float(y));
   vec3 s=texture2D(grain,(cell+g+.5)/256.).xyz;
   vec2 d=g+.08+.84*s.xy-f;
   float k=dot(d,d);
   b=min(b,max(a,k));
   if(k<a){a=k;seed=s.z;}
 }
 float vein=sqrt(b)-sqrt(a);
 return vec2(streak(vein,48.)+.23*streak(vein,13.),seed);
}
void main(){
 vec3 n=normalize(N);
 if(n.z<0.)n=-n;
 vec3 r=reflect(normalize(V),n);
 float rim=pow(max(0.,1.-n.z),2.);
 float lit=.5+.5*dot(n,normalize(vec3(-.42,.81,.38)));
 float glare=streak(r.y-.22*r.x-.46,17.)+.58*streak(r.x-.77,29.)+.34*streak(r.y+.35,30.);
 float e=min(edge.x,min(edge.y,edge.z));
 float seam=1.-smoothstep(0.,max(.0001,fwidth(e)*.86),e);
 float flow=surge*pow(.5+.5*cos(local.z*1.48+time*5.6+abs(local.y)*2.6),5.);
 vec3 c;
 if(metal< -5.5){
   c=vec3(1.,.72,.365)+snow*(.18*flow+.13*sin(time*1.5+local.z*24.));
 }else if(metal< -3.5 || (metal>=-.5 && metal<1.5)){
   vec3 a=abs(surface);
   vec2 uv=a.y>max(a.x,a.z)?local.xz:a.x>a.z?local.zy:local.xy;
   float mist=.55*noise(uv*8.+r.xy*.35)+.3*noise(uv*18.)+.15*noise(uv*71.);
   vec2 vein=fissure(uv*4.8+mist*.11);
   float crystal=step(metal,-3.5);
   float deep=step(.5,metal);
   // A second layer of refracting facets slides behind the fixed surface.
   vec2 inner=fissure(uv*8.3+.28*r.xy+mist*.37);
   float light=.31*lit+.29*vein.y+.21*mist+.1*n.x+.15*rim-.17*deep+.07*crystal;
   light+=.21*(inner.y-.5)+.084*sin(dot(n,vec3(8.1,11.3,-5.4))+local.y*3.);
   c=mix(vec3(.008,.028,.113),vec3(.188,.37,.743),smoothstep(.21,.61,light));
   c=mix(c,snow,smoothstep(.59,.96,light));
   c+=vec3(.5,.765,1.)*(.53*vein.x+.28*inner.x+.28*rim+.51*glare+(.05+.135*crystal)*seam);
   c+=snow*streak(r.x+r.y*.4+.62,26.)*.48;
   c+=ice*surge*.13+ice*flow*(.38+crystal*.47);
 }else if(metal< -2.5){
   // Read from bow to stern on starboard and reverse on port.
   vec2 uv=vec2(.5-sign(local.x)*(local.z-2.48)/2.28,.5-(local.y-.04)/.495);
   vec2 mark=texture2D(insignia,clamp(uv,0.,1.)).rg;
   vec2 vein=fissure(local.zy*4.3);
   float border=smoothstep(.65,1.,abs(local.z-2.48));
   c=vec3(.006,.019,.062)+ice*(.083*lit+.14*glare+.073*noise(local.zy*11.)+.045*vein.y+border*(.13+.38*vein.x));
   c+=ice*mark.g*(.52+.35*surge)+snow*mark.r*1.23;
 }else if(metal< -1.5){
   vec2 facade=vec2((local.x+.73*local.z)*67.,local.y*61.);
   float floors=step(.37,fract(facade.y))*step(.59,noise(floor(facade)+.5));
   float panes=noise(floor(facade*vec2(1.,.12))+.5);
   float reflection=streak(r.x+r.y*.29-.52,.94+panes*6.);
   c=vec3(.006,.025,.108)+ice*(.53*lit+.29*rim+.38*glare+.27*panes)+snow*(.12*seam+.61*reflection);
   c+=floors*mix(vec3(.42,.67,1.),vec3(1.,.65,.24),step(.78,panes))*.78;
   c+=flow*vec3(.36,.62,.83);
 }else if(metal<-.5){
   c=mix(ice,snow,.65+.29*lit)+.31*flow;
 }else if(metal<2.5||abs(metal-7.)<.5){
   c=vec3(.005,.013,.039)+vec3(.061,.143,.283)*(.46*lit+.23*rim+.33*glare+.18*seam+.09*noise(local.xz*100.));
   if(metal<2.5)c+=ice*(.085+.095*lit+.072*seam);
 }else if(metal<3.5){
   c=vec3(.016,.081,.21)+canopyTint*(.38*lit+.19)+snow*(.9*glare+.09*seam+.61*rim)+ice*flow;
   c+=ice*streak(r.y-.1,6.)*.42+snow*.4*streak(r.y+.62,9.);
 }else if(metal<4.5){
   c=vec3(.6,.26,.065)+sun*(.55*lit+.53*rim)+snow*(glare+.14*seam+.25*streak(r.x-.1,4.));
 }else if(metal<5.5){
   c=sun+vec3(.25,.34,.57)*(.44+.32*sin(time*2.+local.z*9.)+flow);
 }else if(metal<6.5){
   c=vec3(.18,.78,1.)*jetTint+snow*(.12+flow);
 }else{
   c=vec3(.068,.197,.47)+ice*(.69*lit+.36*glare)+snow*(.58*rim+.21*seam+.21*flow);
 }
 c+=snow*(pulse+.26*streak(local.z+.4*local.x-glint,10.));
 gl_FragColor=vec4(mix(c,vec3(.039,.058,.107)+.24*c,off),1.);
}

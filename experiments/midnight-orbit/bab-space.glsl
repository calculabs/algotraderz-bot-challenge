precision highp float;
uniform sampler2D noiseTex,earth,galaxy;
uniform float reveal,showcase,aspect,clock,orbit,thrust,zoomOut;
uniform vec2 drift;
varying vec2 coords;
float noise(vec2 p){return texture2D(noiseTex,p/512.).r;}
float mist(vec2 p){
 mat2 rot=mat2(1.61,1.19,-1.19,1.61);
 float sum=0.,a=.55;
 for(int j=0;j<6;j++){sum+=a*noise(p);p=rot*p+2.42;a*=.52;}
 return sum;
}
float sat(float v){return clamp(v,0.,1.);}
// LANDING
// VICTORY
void main(){
 vec2 pos=(coords-.5)*vec2(aspect,1.);
 vec2 p=pos*(1.+.078*thrust+.075*(zoomOut-1.))+drift;
 if(descent>.55){
  gl_FragColor=vec4(cloudLayer(pos,spaceport(coords)),1.);return;
 }
 float dive=smoothstep(.01,.58,descent);
 float tilt=.136*sin(5.71*descent);
 p=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*p;
 p=p*exp(-2.4*dive)+vec2(-.073,-.26)*dive;
 vec3 color;
 if(victory>=.51){
  color=victorySky(p);
 } else {
 vec2 tc=(p+vec2(.002*cos(clock*.034),.002*sin(clock*.069)))*vec2(.31,.8)+.5;
 tc.y=mix(tc.y,.64+pos.y*.62+(drift.y-.295),showcase);
 vec3 sky=texture2D(galaxy,tc).rgb;
 if(showcase>.5)sky=sky*smoothstep(.39,.51,tc.y)*vec3(.31,.49,.67)+vec3(.01,.026,.052);
 if(showcase<.5){
 // Crescent with a blue atmospheric shell
 vec2 m=p-vec2(min(.307,aspect*.21),.214);
 float radius=min(.228,aspect*.286),r=length(m)/radius;
 float z=sqrt(max(0.,1.-r*r));
 vec3 N=vec3(m/radius,z);
 float sun=dot(N,normalize(vec3(-.78,.32,-.63)));
 vec2 rock=vec2(N.x*.74+z*.2,N.y*1.5+.22*N.x)*9.;
 float cloud=mist(rock+mist(rock*.5)*2.);
 float glow=exp(-abs(1.-r)*18.);
 vec3 dark=vec3(.024,.025,.076)+vec3(.06,.035,.17)*pow(sat(1.-z),1.9);
 vec3 lit=mix(vec3(.26,.26,.66),vec3(1.04,.8,1.),cloud);
 vec3 planet=dark+lit*pow(max(0.,sun),.59)*(.64+cloud*.84);
 planet+=vec3(.6,.54,1.)*pow(sat(1.-z),3.7)*(.32+max(0.,sun));
 sky+=vec3(.115,.094,.34)*exp(-abs(1.-r)*4.8)*(.45+max(0.,sun));
 sky=mix(planet,sky,smoothstep(.998,1.004,r));
 sky+=vec3(.25,.26,.6)*(.45+max(0.,sun))*(glow*.48+exp(-abs(1.-r)*159.));
 // Icy rings, against the light on the far side
 vec2 ring=mat2(.931,-.365,.365,.931)*m/radius;
 float h=length(ring*vec2(1.,5.65));
 float band=smoothstep(1.17,1.33,h)*(1.-smoothstep(1.91,2.05,h));
 float line=texture2D(noiseTex,vec2(h*.39,.33)).r;
 float gap=smoothstep(.015,.033,abs(h-1.68));
 vec3 frost=mix(vec3(.49,.54,.97),vec3(1.,.51,.64),smoothstep(-.4,1.72,-ring.x));
 float litSide=mix(.13,.87,smoothstep(-.23,.83,-ring.x));
 float front=ring.y<0.?1.:smoothstep(.994,1.,r);
 float density=(.12+.54*line+.19*sin(h*89.))*gap*band;
 density+=.38*exp(-abs(h-2.07)*180.)+.23*exp(-abs(h-1.15)*128.);
 sky=mix(sky,frost,density*litSide*front);
 }
 // Limb and oceans
 float R=2.16;
 vec2 g=vec2(p.x,p.y+R-.01);
 float height=length(g)-R;
 float flareX=mix(-min(.315,aspect*.245),aspect*.32,showcase);
 float da=p.x-flareX;
 float hot=exp(-abs(da)*6.);
 vec3 air=mix(vec3(.083,.42,1.),vec3(1.,.29,.59),hot);
 color=sky;
 if(height<0.){
  vec3 n=vec3(g.x,g.y,sqrt(max(0.,R*R-dot(g,g))))/R;
  // Rotate Earth about its pole. Texture north is up.
  float a=.401+.039*sin(orbit*2.);
  vec3 q=vec3(n.x,n.y*cos(a)-n.z*sin(a),n.y*sin(a)+n.z*cos(a));
  vec2 uv=vec2(atan(q.x,q.z)/6.2831853+.28+orbit,asin(q.y)/3.141593+.5);
  vec3 raw=texture2D(earth,uv).rgb;
  float lights=smoothstep(.10,.84,raw.r);
  float land=max(.0,raw.r-.035)*.6;
  vec2 fogUV=vec2(uv.x*163.+clock*.035,uv.y*72.);
  float w=mist(fogUV*.27);
  float fog=mist(fogUV+vec2(w*6.,w*3.));
  vec3 sea=vec3(.006,.017,.055)+vec3(.065,.17,.34)*land+vec3(.014,.042,.12)*raw.b;
  sea+=vec3(1.04,.64,.31)*pow(lights,.88)+vec3(.1,.13,.16)*lights*lights;
  sea+=vec3(.55,.22,.074)*texture2D(earth,uv,2.6).r;
  color=mix(sea,vec3(.2,.33,.54)*(.47+.53*w),.65*smoothstep(.44,.85,fog));
  color+=air*(.53+.19*w)*exp(height*10.2);
  color*=.78+.22*smoothstep(-.48,-.04,height);
 } else {
  color+=air*exp(-height*13.)*.28;
  color+=vec3(.19,.073,.41)*exp(-height*5.4)*.43;
 }
 color+=air*(.84*exp(-abs(height)*87.)+.25*exp(-abs(height)*32.));
 color+=vec3(.65,.95,1.)*.91*exp(-abs(height)*390.);
 vec2 s=vec2(da,height);
 color+=vec3(.997,.4,.174)*(.46*exp(-length(s)*11.)+1.85*exp(-length(s)*65.));
 color+=vec3(1.,.43,.34)*exp(-length(vec2(s.x*.19,s.y*3.9))*47.);
 color+=vec3(.72,.93,1.)*exp(-length(s)*231.);
 float curtain=height-.039-.012*sin(11.*p.x+.29*clock)-.024*noise(vec2(p.x*8.+clock*.07,9.));
 float ray=noise(vec2(p.x*180.-clock*.3,6.));
 color+=vec3(.04,.55,.78)*(.37+.63*ray)*exp(-abs(curtain)*41.)*smoothstep(-.19,.47,p.x)*.42;
 color*=1.-showcase*.46*exp(-abs(height)*6.);
 }
 if(victory>0. && victory<1.)color+=jumpLight(pos,victory);
 vec2 delta=pos-vec2(0.,.06);
 float d=length(delta),a=atan(delta.y,delta.x)*105.042;
 vec2 dust=texture2D(noiseTex,vec2(floor(a)+.5,12.5)/512.).rr;
 float speed=.018+.56*thrust;
 float distanceOut=fract(dust.x*33.+clock*.049+orbit*19.);
 float len=distanceOut*distanceOut;
 float star=(1.-smoothstep(.0,.22,abs(fract(a)-.5)))*(1.-smoothstep(.0,.001+len*speed*.34,abs(d-len)));
 color+=vec3(.39,.67,1.)*star*len*(.17+thrust)*smoothstep(.09,.7,dust.x);
 color*=1.-.29*pow(length(coords-.5)*1.3,2.);
 color+=.011*(noise(gl_FragCoord.xy)-.5);
 gl_FragColor=vec4(cloudLayer(pos,color),1.)*reveal;
}

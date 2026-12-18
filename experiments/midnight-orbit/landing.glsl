// The deck faces west. Project the floor using a vanishing point below the skyline.
uniform float descent;
uniform float padHeat[12];
uniform vec4 bays; // top, row height, camera tilt, selected slot
uniform vec4 lineA,lineB,lineC; // center, column spacing, radius, count
float hash1(float seed) { return fract(sin(seed*19.278)*4182.776); }
float lineGlow(float d, float width) { return exp(-abs(d)/width); }
const vec3 ember=vec3(1.,.34,.32),violet=vec3(.52,.28,.98),ice=vec3(.19,.66,1.);
uniform vec4 walkEye,walkBasis,walkDeck;
// Longitude runs from -pi to +pi. Keep every layer periodic across the aft
// windows, from the distant mountain range to the elevated rail in front.
const float TAU=6.2831853;
const vec3 aqua=vec3(.13,.88,1.),pink=vec3(1.,.12,.52);
vec3 district(vec3 col,vec2 p){
 float sector=p.x*(12./TAU);
 float id=mod(floor(sector),12.);
 float kind=mod(id+floor(id/4.),3.);
 float x=(fract(sector)-.5)*(TAU/12.)+.043*cos(id*7.);
 float y=p.y;
 float h=.116+.028*sin(id*2.5);
 vec3 trim=mix(aqua,pink,.5+.5*cos(id*5.));
 vec3 metal=vec3(.034,.042,.14);
 if(kind<.5){
   // Orbital elevator with two cantilevered observation decks.
   float halfWidth=.005+.026*pow(max(0.,1.-y/h),2.);
   float spire=abs(x)-halfWidth;
   if(spire<0.&&y<h)col=metal+trim*(.11+.65*lineGlow(spire,.0014));
   if(abs(x)<.0016&&y<h+.051)col=metal;
   for(int i=0;i<2;i++){
    float level=h-float(i)*.022;
    float d=length(vec2(x,(y-level)*5.))-(.046-.015*float(i));
    if(d<0.)col=metal+trim*.26*step(.4,fract(x*235.));
    col+=trim*(.94*lineGlow(d,.003)+.24*lineGlow(d,.016));
   }
   col+=pink*(.6+.38*sin(clock*3.+id))*exp(-length(vec2(x,y-h-.051))*285.)*3.;
 }else if(kind<1.5){
   // A launch ring supported by twin piers. Lights travel along the inner rail.
   vec2 v=vec2(x,y-h*.69);
   float a=atan(v.y,v.x),r=length(v)-h*.49;
   float leg=abs(abs(x)-.037+.24*(y-h*.29));
   if(leg<.006&&y<h*.39)col=metal+trim*.32;
   if(abs(r)<.006)col=metal;
   col+=trim*(.85*lineGlow(abs(r)-.005,.0015)+.24*lineGlow(r,.014)
        +lineGlow(r,.002)*(.3+.7*step(.66,fract(a*9.5493-clock*.38))));
 }else{
   // A pair of sail towers with a suspended tram between them.
   float u=abs(x);
   float roof=h+.025*sign(x)-abs(u-.045)*1.45;
   float d=u-.028-.025*pow(max(0.,1.-y/h),2.);
   if(abs(d)<.021&&y<roof){
     col=metal+trim*(.16*step(.4,fract(y*165.))+.85*lineGlow(abs(d)-.019,.0016));
   }
   if(u<.049){
     float bridge=y-.54*h-7.*x*x;
     if(abs(bridge)<.006)col=metal;
     col+=trim*lineGlow(bridge,.0013)*1.3;
   }
 }
 return col;
}
vec3 sunset(vec2 p){
 float x=p.x,y=p.y;
 vec2 sun=p-vec2(0.,.084);
 float r=length(sun);
 vec2 circle=vec2(sin(x),cos(x));
 float day=pow(.5+.5*circle.y,2.);
 vec3 sky=texture2D(galaxy,vec2(.5+.39*circle.x,.53+y+.17*(1.-circle.y))).rgb;
 vec3 col=sky*.63+mix(vec3(.02,.035,.16),vec3(.11,.04,.22),day);
 col+=mix(vec3(.1,.38,.84),vec3(.91,.18,.32),day)*exp(-y*9.);
 col+=ember*.79*exp(-r*8.);
 float cut=smoothstep(-.01,.057,sun.y);
 float sunDisc=(1.-smoothstep(.109,.111,r))*max(cut,smoothstep(.2,.27,fract(sun.y*81.)));
 col=mix(col,mix(vec3(.99,.19,.4),vec3(1.,.89,.51),smoothstep(-.06,.11,sun.y)),sunDisc);
 // A blue crescent rises opposite the sun.
 float moon=length(vec2(circle.x,y-.141))-.071;
 if(circle.y<0.){
   float phase=smoothstep(.07,.073,length(vec2(circle.x+.024,y-.149)));
   if(moon<0.)col=mix(vec3(.077,.084,.23),vec3(.59,.86,1.),phase);
   col+=aqua*(.26+.7*phase)*(.35*lineGlow(moon,.024)+.7*lineGlow(moon,.002));
 }
 float haze=mist(circle*3.+vec2(clock*.009,y*23.));
 col+=mix(vec3(.1,.24,.54),vec3(.28,.13,.34),day)*smoothstep(.51,.82,haze);
 float peak=.009+.068*mist(circle*13.)+.016*sin(x*12.);
 col=mix(col,vec3(.115,.088,.27)+ember*.37*exp(-r*6.),1.-smoothstep(peak-.001,peak+.001,y));
 for(int k=0;k<2;k++){
   float lane=x/TAU*(k==0?382.:235.)+float(k)*5.38;
   float b=mod(floor(lane),k==0?382.:235.),v=hash1(b+float(k)*44.);
   float h=.012+.078*v*v*(.36+.69*smoothstep(.02,.28,abs(x)));
   float inset=abs(fract(lane)-.5);
   vec3 tint=mix(aqua,pink,v);
   if(y<h && inset<.468){
    vec2 win=vec2(lane*5.,y*280.);
    float on=step(.6,hash1(floor(win.x)+63.*floor(win.y)));
    float led=step(.55,fract(win.x))*step(.4,fract(win.y))*on;
    col=mix(vec3(.07,.075,.18),vec3(.021,.035,.11),float(k))+
     vec3(.14,.05,.12)*exp(-r*6.)+led*tint*.7;
    if(v>.72)col+=tint*(.78*lineGlow(y-h+.006,.0011)+.61*lineGlow(inset-.39,.042));
   }
   if(v>.87&&inset<.032&&y<h+.021)col=vec3(.02,.03,.09);
   if(v>.87)col+=pink*exp(-length(vec2(inset*.02,y-h-.021))*710.);
   if(k==0)col=district(col,p);
 }
 // An elevated express circles the bay, with illuminated carriage windows.
 float rail=y-.032-.009*sin(x*10.)-.005*cos(x*5.);
 if(abs(rail)<.005||(rail<0.&&abs(fract(x*54./TAU)-.5)<.032))col=vec3(.021,.028,.084);
 col+=violet*.88*lineGlow(rail+.003,.0017);
 float car=fract(x*(8./TAU)-clock*.103);
 if(car<.20&&rail>.003&&rail<.015){
   col=vec3(.075,.115,.27)+aqua*step(.25,fract(car*78.))*step(.007,rail)*step(rail,.012);
 }
 col+=aqua*.42*lineGlow(rail-.005,.01)*step(car,.2);
 // Navigation lights follow two opposing air routes.
 for(int k=0;k<2;k++){
   float f=float(k);
   float u=fract(x*(7.+f*4.)/TAU+clock*(.046-.117*f)+.28*f);
   float d=y-.105-.066*f-.029*sin(x*(4.+f)+f*4.);
   vec3 tint=mix(vec3(1.,.63,.3),aqua,f);
   col+=tint*lineGlow(d,.0018)*exp(-abs(u-.5)*22.);
   col+=vec3(1.,.94,.85)*exp(-length(vec2((u-.5)*.37,d))*320.)*2.;
 }
 return col;
}
// WINDOWS
vec3 skyline(vec2 p, float span){
  vec3 col=panorama(outlook.y,p,span);
  if(outlook.z<1.)col=mix(panorama(outlook.x,p,span),col,outlook.z);
  // Angular blast doors, inner rim lights and roof braces.
  float edge=min(p.y-.005,min(.27-p.y-.037*(span>3.?.36*abs(sin(6.*p.x)):abs(p.x)),span-abs(p.x)-.38*abs(p.y-.11)));
  if(edge<0.){
   float ribs=pow(abs(cos((p.x+p.y*.45)*28.)),12.);
   col=vec3(.014,.024,.061)+vec3(.035,.06,.113)*ribs;
   col+=ice*(.55*lineGlow(edge+.009,.0014)+.16*lineGlow(edge+.01,.01));
   col+=violet*.37*lineGlow(edge+.022,.0013);
   if(p.y>.18)col+=vec3(.34,.56,.93)*lineGlow(edge+.055,.0017)*step(.27,fract(p.x*5.));
  }
  col+=ice*.27*lineGlow(edge,.009);
  col+=ice*.47*lineGlow(p.y-.003,.0018);
 return col;
}
vec3 platform(vec3 col, vec2 d, float slot){
   bool chosen=abs(slot-bays.w)<.1;
   float heat=padHeat[int(slot)];
   float a=atan(d.y,d.x),rr=length(d);
   vec3 tint=chosen?vec3(.95,.54,.27):mix(ice,violet,.29+.23*sin(a));
   tint=mix(tint,vec3(.37,.87,1.),heat*.88);
   float ticks=step(.78,fract(a*18.46));
   col+=tint*(1.-smoothstep(1.,1.25,rr))*(.15*lineGlow(rr-1.,.22)+.048*exp(-abs(d.x)*2.));
   if(rr<1.)col=mix(col,vec3(.016,.027,.073)+.053*tint*rr,.92);
   col+=tint*(.83*lineGlow(rr-.99,.019)+.27*lineGlow(rr-.94,.014));
   col+=tint*lineGlow(rr-.842,.035)*(.18+.53*ticks);
   col+=tint*(.51*lineGlow(rr-.7,.012)+.09*lineGlow(rr-.7,.17));
   col+=tint*.58*lineGlow(rr-.98,.074)*pow(max(0.,cos(a*3.+clock*.94)),22.);
   col*=.99-.83*exp(-dot(d,d)*4.);
   col+=tint*heat*(.46*lineGlow(rr-.98,.092)+.64*lineGlow(rr-.845,.024)
     +.36*exp(-rr*rr*2.9))*(1.-smoothstep(1.,1.25,rr));
 return col;
}
vec3 staged(vec2 uv){
 float brake=1.-smoothstep(.57,1.,descent);
 vec2 p=(uv-vec2(.5,.665))*vec2(aspect,1.);
 p*=1.+.72*brake;
 p.y+=brake*.19;
 vec2 floorPos=vec2(p.x/aspect+.5,.335-p.y);
 float tilt=bays.z;
 p.y-=tilt*.48;
 vec3 col;
 if(p.y>0.){
  col=skyline(p,.473*aspect);
 }else{
  float depth=-p.y;
  float z=1./(.18+depth);
  vec2 floorUV=mix(vec2(p.x*z,z)*vec2(1.72,1.33),vec2(p.x*5.,-depth*5.),tilt);
  vec2 seam=abs(fract(floorUV+.5)-.5)/max(vec2(.0001),fwidth(floorUV));
  float grain=noise(vec2(p.x*102.,depth*1540.));
  col=vec3(.012,.022,.062)+vec3(.053,.088,.16)*exp(-depth*3.);
  col+=mix(violet,ice,.5+.5*sin(p.x*13.))*(.22+.18*grain)*exp(-depth*6.);
  float light=(1.-smoothstep(.5,1.,tilt))*mix(step(.5,outlook.x),step(.5,outlook.y),outlook.z);
  col+=mix(ember,windowLight(),light)*(.13+.08*grain)*exp(-abs(p.x)*6.-depth*5.);
  col+=light*windowLight()*(.04+.115*grain)*exp(-depth*8.);
  col+=ice*(.15*exp(-min(seam.x,seam.y)*1.1)+.22*lineGlow(depth-.019,.001));
  col+=ice*.5*lineGlow(abs(p.x)*z-1.39,.009)*step(.19,fract(z*6.))*(1.-tilt);
  float edge=abs(floorPos.x-.5);
  col+=mix(violet,ice,edge)*tilt*(.6*lineGlow(edge-.477,.0017)+.14*lineGlow(edge-.477,.014));
  col+=ice*tilt*lineGlow(edge-.487,.002)*step(.4,fract(depth*21.));
  col+=ice*.48*exp(-depth*90.);
  // Project each magnetic berth beneath its matching hull.
  float row=floor((floorPos.y-bays.x)/bays.y);
  vec4 pads=row<.5?lineA:row<1.5?lineB:lineC;
  float lane=(floorPos.x-.5)/pads.y+pads.w*.5;
  if(row>=0.&&row<3.&&lane>=0.&&lane<pads.w){
   float slot=(row<.5?0.:row<1.5?lineA.w:lineA.w+lineB.w)+floor(lane);
   vec2 d=vec2((fract(lane)-.5)*pads.y*aspect,(floorPos.y-pads.x)/mix(.213,1.,tilt))/pads.z;
   col=platform(col,d,slot);
  }
 }
 return col*(1.-.47*dot(uv-.5,uv-.5))+.009*(noise(gl_FragCoord.xy)-.5);
}
// Cast each screen ray into the same bay coordinates as the Babylon hulls.

vec3 hall(vec2 uv){
 vec3 ray=vec3((uv-.5)*vec2(aspect,1.),-walkDeck.x);
 vec2 cs=walkBasis.xy,cp=walkBasis.zw;
 ray.yz=vec2(dot(ray.yz,cp),dot(ray.yz,vec2(-cp.y,cp.x)));
 ray.xz=vec2(dot(ray.xz,cs),dot(ray.xz,vec2(-cs.y,cs.x)));
 vec3 origin=walkEye.xyz;
 float azimuth=atan(ray.x,-ray.z);
 float slope=ray.y/max(length(ray.xz),.001);
 // Illuminated vertical ribs outline the observation windows around the apron.
 vec2 outward=normalize(ray.xz);
 float radius=max(20.,length(origin.xz)+2.);
 float along=dot(origin.xz,outward);
 float reach=sqrt(along*along+radius*radius-dot(origin.xz,origin.xz))-along;
 vec2 wall=origin.xz+outward*reach;
 float arc=atan(wall.x,-wall.y)*1.9098593+.5;
 float rib=abs(fract(arc+.5)-.5);
 float lit=exp(-abs(rib-.049)*105.)+.18*exp(-rib*10.);
 float altitude=slope+origin.y/reach;
 vec3 col;
 if(altitude>=0.){
   float x=azimuth;
   col=skyline(vec2(x,altitude*.8),4.);
   if(rib<.038) col=vec3(.013,.021,.06);
   col+=ice*lit*.83;
 }else{
   vec2 w=origin.xz-ray.xz*origin.y/ray.y;
   float dist=length(w-origin.xz);
   vec2 path=w/walkDeck.y;
   vec2 grid=path*2.;
   vec2 line=abs(fract(grid+.5)-.5)/max(vec2(.0001),fwidth(grid));
   float glow=exp(-min(line.x,line.y)*.92);
   float grain=noise(w*vec2(7.,125.));
   col=vec3(.019,.032,.087)+ice*.135*glow;
   col+=mix(ice,violet,.5+.5*cos(w.x))*(.028+.023*grain);
   col+=mix(windowLight(),ice,.35-.35*cos(azimuth))*(.56+.44*pow(cos(6.*azimuth),2.))*exp(slope*4.)*(.6+.4*grain);
   col+=ice*.23*lit*exp(slope*2.);
   // Inlaid running lights mark the outer edges of the lanes.
   float sideline=abs(path.x)-walkDeck.w*.5;
   col+=ice*(.65*lineGlow(sideline,.006)+.15*lineGlow(sideline,.053));
   col+=violet*lineGlow(sideline-.06,.01)*step(.4,fract(path.y*4.));
   float row=floor(path.y+walkDeck.z*.5);
   vec4 pads=row<.5?lineA:row<1.5?lineB:lineC;
   float lane=path.x+pads.w*.5;
   if(row>=0.&&row<walkDeck.z&&lane>=0.&&lane<pads.w){
     float slot=(row<.5?0.:row<1.5?lineA.w:lineA.w+lineB.w)+floor(lane);
     vec2 d=vec2(fract(lane)-.5,path.y-row+(walkDeck.z-1.)*.5)*2.62;
     col=platform(col,d,slot);
   }
   col=mix(col,vec3(.057,.103,.22),smoothstep(30.,140.,dist));
   col+=ice*.48*exp(115.*altitude);
 }
 return col*(1.-.49*dot(uv-.5,uv-.5))+.008*(noise(gl_FragCoord.xy)-.5);
}
vec3 spaceport(vec2 uv){
 if(walkEye.w<=0.)return staged(uv);
 if(walkEye.w>=1.)return hall(uv);
 return mix(staged(uv),hall(uv),walkEye.w);
}
vec3 cloudLayer(vec2 pos,vec3 scene){
 float fog=smoothstep(.30,.54,descent)*(1.-smoothstep(.57,.79,descent));
 if(fog<=0.)return scene;
 vec2 uv=pos*mix(6.,1.3,smoothstep(.32,.76,descent))+vec2(3.,descent*6.);
 float billow=mist(uv+mist(uv+4.)*1.94);
 vec3 cloud=mix(vec3(.09,.16,.39),vec3(.68,.82,.99),billow);
 cloud+=vec3(.38,.14,.27)*exp(-length(pos-vec2(-.2,.23))*2.5);
 return mix(scene,cloud,smoothstep(0.,1.,fog+(billow-.5)*fog*(1.-fog)*2.));
}

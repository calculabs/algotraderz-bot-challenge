// The deck faces west. Project the floor using a vanishing point below the skyline.
uniform float descent;
uniform vec4 bays; // columns, rows, visible pilots, selected slot
float hash1(float seed) { return fract(sin(seed*19.278)*4182.776); }
float lineGlow(float d, float width) { return exp(-abs(d)/width); }
vec3 spaceport(vec2 uv){
 float brake=1.-smoothstep(.57,1.,descent);
 vec2 p=(uv-vec2(.5,.665))*vec2(aspect,1.);
 p*=1.+.72*brake;
 p.y+=brake*.19;
 vec2 sun=p-vec2(0.,.074);
 float r=length(sun);
 vec3 ember=vec3(1.,.34,.32),violet=vec3(.52,.28,.98),ice=vec3(.19,.66,1.);
 float flicker=.94+.06*sin(clock*2.2);
 vec3 col;
 if(p.y>0.){
  vec3 sky=texture2D(galaxy,vec2(.5+.32*p.x,.53+p.y)).rgb;
  col=sky*.65+vec3(.11,.06,.23)+vec3(.6,.17,.27)*exp(-p.y*11.);
  col+=ember*.73*exp(-r*8.);
  float cut=smoothstep(-.01,.057,sun.y);
  float sunDisc=(1.-smoothstep(.109,.111,r))*max(cut,smoothstep(.2,.27,fract(sun.y*81.)));
  col=mix(col,mix(vec3(.99,.19,.4),vec3(1.,.89,.51),smoothstep(-.06,.11,sun.y)),sunDisc);
  // Contrails and distant mountains behind the terminal.
  float haze=mist(vec2(p.x*3.+clock*.009,p.y*23.));
  col+=vec3(.28,.13,.34)*smoothstep(.51,.82,haze);
  float peak=.017+.082*mist(vec2(p.x*12.,6.17))+.026*sin(p.x*12.);
  col=mix(col,vec3(.18,.106,.32)+ember*.27*exp(-r*6.),1.-smoothstep(peak-.001,peak+.001,p.y));
  for(int k=0;k<2;k++){
   float lane=p.x*(k==0?61.:39.)+float(k)*5.38;
   float b=floor(lane),v=hash1(b+float(k)*44.);
   float h=.012+.078*v*v*(.4+.7*smoothstep(.02,.28,abs(p.x)));
   float inset=abs(fract(lane)-.5);
   if(p.y<h && inset<.468){
    vec2 win=vec2(lane*5.,p.y*292.);
    float on=step(.69,hash1(floor(win.x)+63.*floor(win.y)));
    float led=step(.6,fract(win.x))*step(.44,fract(win.y))*on;
    col=mix(vec3(.07,.075,.18),vec3(.021,.035,.11),float(k))+
     vec3(.14,.05,.12)*exp(-r*6.)+led*mix(ice,ember,v)*.62;
   }
   if(v>.87&&inset<.032&&p.y<h+.021)col=vec3(.02,.03,.09);
   if(v>.87)col+=vec3(1.,.15,.25)*exp(-length(vec2(inset*.02,p.y-h-.021))*1250.)*flicker;
  }
  // Angular blast doors, inner rim lights and roof braces.
  float edge=min(p.y-.005,min(.27-p.y-.037*abs(p.x),.473*aspect-abs(p.x)-.38*abs(p.y-.11)));
  if(edge<0.){
   float ribs=pow(abs(cos((p.x+p.y*.45)*28.)),12.);
   col=vec3(.014,.024,.061)+vec3(.035,.06,.113)*ribs;
   col+=ice*(.55*lineGlow(edge+.009,.0014)+.16*lineGlow(edge+.01,.01));
   col+=violet*.37*lineGlow(edge+.022,.0013);
   if(p.y>.18)col+=vec3(.34,.56,.93)*lineGlow(edge+.055,.0017)*step(.27,fract(p.x*5.));
  }
  col+=ice*.27*lineGlow(edge,.009);
  col+=ice*.47*lineGlow(p.y-.003,.0018);
 }else{
  float depth=-p.y;
  float z=1./(.18+depth);
  vec2 floorUV=vec2(p.x*z, z)*vec2(1.72,1.33);
  vec2 seam=abs(fract(floorUV+.5)-.5)/max(vec2(.0001),fwidth(floorUV));
  float grain=noise(vec2(p.x*102.,depth*1540.));
  col=vec3(.012,.022,.062)+vec3(.053,.088,.16)*exp(-depth*3.);
  col+=mix(violet,ice,.5+.5*sin(p.x*13.))*(.22+.18*grain)*exp(-depth*6.);
  col+=ember*(.13+.08*grain)*exp(-abs(p.x)*6.-depth*5.);
  col+=ice*(.15*exp(-min(seam.x,seam.y)*1.1)+.22*lineGlow(depth-.019,.001));
  col+=ice*.5*lineGlow(abs(p.x)*z-1.39,.009)*step(.19,fract(z*6.));
  col+=ice*.48*exp(-depth*90.);
  // Project each magnetic berth beneath its matching hull.
  vec2 q=vec2(p.x/aspect+.5,depth);
  float rowH=.525/bays.y,row=clamp(floor(q.y/rowH),0.,bays.y-1.);
  float count=clamp(bays.z-row*bays.x,0.,bays.x);
  float spacing=.94/bays.x;
  float lane=(q.x-.5)/spacing+count*.5;
  if(lane>=0.&&lane<count){
   float slot=row*bays.x+floor(lane);
   bool chosen=abs(slot-bays.w)<.1;
   float radius=min(min(spacing*aspect*.422,rowH*.77),.228);
   vec2 d=vec2((fract(lane)-.5)*spacing*aspect,(q.y-(row+.43)*rowH-min(.062,.38*radius))*4.7)/radius;
   float a=atan(d.y,d.x),rr=length(d);
   vec3 tint=chosen?vec3(.95,.54,.27):mix(ice,violet,.29+.23*sin(a));
   float ticks=step(.78,fract(a*18.46));
   col+=tint*(.15*lineGlow(rr-1.,.22)+.048*exp(-abs(d.x)*2.));
   if(rr<1.)col=mix(col,vec3(.016,.027,.073)+.053*tint*rr,.92);
   col+=tint*(.83*lineGlow(rr-.99,.019)+.27*lineGlow(rr-.94,.014));
   col+=tint*lineGlow(rr-.842,.035)*(.18+.53*ticks);
   col+=tint*(.51*lineGlow(rr-.7,.012)+.09*lineGlow(rr-.7,.17));
   col+=tint*.58*lineGlow(rr-.98,.074)*pow(max(0.,cos(a*3.+clock*.94)),22.);
   col*=.99-.83*exp(-dot(d,d)*4.);
  }
 }
 return col*(1.-.47*dot(uv-.5,uv-.5))+.009*(noise(gl_FragCoord.xy)-.5);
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

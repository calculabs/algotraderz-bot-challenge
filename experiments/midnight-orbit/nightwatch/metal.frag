precision highp float;
varying vec3 obj,N,P;
varying vec2 material;
uniform float time;
float sat(float x){return clamp(x,0.,1.);}
float band(float x,float k){return exp(-abs(x)*k);}
float hash(vec2 p){
 vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
vec3 env(vec3 r){
 float y=r.y+.22*r.x;
 vec3 light=vec3(.047,.048,.068)*smoothstep(-.16,.47,y);
 light+=vec3(.46,.42,.56)*band(y-.72,10.)*smoothstep(-.6,.12,-r.z);
 light+=vec3(.53,.59,.81)*band(r.x+.31*r.z+.58,21.)*smoothstep(-.1,.6,r.y);
 light+=vec3(1.,.87,.83)*pow(sat(dot(r,normalize(vec3(-.7,.47,-.5)))),25.);
 light+=vec3(.51,.57,.71)*band(y+.33,24.);
 light+=vec3(.297,.032,.043)*band(y+.13,23.)*sat(.8+r.x);
 light+=vec3(.58,.58,.69)*pow(sat(dot(r,normalize(vec3(.8,.18,-.5)))),32.);
 // Narrow, broken reflections of the rim light along the two shoulders.
 float window=r.x-.34*r.z+.29;
 light+=vec3(1.19,1.1,1.18)*band(window,16.)*smoothstep(.26,.84,r.y);
 light+=vec3(.92,.924,1.)*band(r.y+.19*r.x+.23,33.)*sat(-r.z+.04);
 light+=vec3(.71,.58,.65)*band(r.y-.34*r.x-.794,17.)*sat(.2-r.z);
 light+=vec3(1.28,1.02,1.1)*band(r.x-.67*r.y+.08,33.)*sat(-r.z);
 return light;
}
void main(){
 vec3 n=normalize(N),v=normalize(-P);
 if(dot(n,v)<0.)n=-n;
 // Use the gradient of the inset to round the last millimeters of each bevel.
 float weight=material.x-floor(material.x+.5);
 vec2 slope=vec2(dFdx(weight),dFdy(weight));
 float grad=length(slope);
 float edge=grad>.00001?exp(-1.21*abs(weight)/grad):0.;
 n=normalize(n-vec3(slope,0.)*(.33*edge/max(.00001,grad)));
 vec3 r=reflect(-v,n);
 float id=floor(material.x+.5);
 vec3 a=vec3(abs(obj.x),obj.y,obj.z);
 float view=sat(dot(n,v));
 float fres=pow(1.-view,3.);
 float sun=sat(dot(n,normalize(vec3(.25,1.,.4))));
 vec3 light=env(r);
 vec3 hot=vec3(1.,.014,.033);
 vec2 q=vec2(a.x+a.y*.794,a.z+.464*a.y);
 float grain=hash(floor(316.*q));
 float variation=.66+.53*material.y;
 // Different grain lengths on the satin skin and the machined edges.
 float spun=hash(floor(q*vec2(571.,48.)));
 float score=step(.93,spun)*step(.37,grain);

 vec3 c=(vec3(.018,.011,.017)+vec3(.023,.021,.026)*sun+light*(.129+.48*fres))*variation;
 c+=.016*(grain-.5)+vec3(.057,.048,.061)*fres;
 if(id==1.)c=c*1.146+vec3(.011,.011,.013);
 if(id==2.)c*=.295;
 if(id==3.)c=c*1.38+light*.288+.008;
 if(id==4.){
   c=vec3(.005,.003,.014)+light*(.017+.124*fres)+vec3(.048,.052,.095)*fres;
   c+=vec3(.068,.062,.082)*edge;
   c+=vec3(.23,.22,.41)*step(.996,grain)*hash(floor(q*209.));
   float arc=obj.x+.198*(3.57-obj.z)+.01+.067*(r.x+.44);
   float flare=1.-smoothstep(.16,.694,abs(obj.z-1.81));
   c+=vec3(.89,.876,1.)*(3.6*band(arc,30.)+.14*band(arc,7.))*sat(r.y+.63)*flare;
   c+=vec3(.055,.069,.134)*band(r.x-.76,13.);
   // Reflections of the dash and sight on the inner laminate.
   vec2 dial=vec2((a.z-1.437)*.85,(a.y-.685)*1.11);
   float rad=length(dial);
   float turns=atan(dial.y,dial.x);
   float tick=step(.9,cos(turns*28.));
   c+=hot*(.341*band(rad-.187,144.)+.268*tick*band(rad-.158,51.)+.171*band(rad,5.))*smoothstep(.38,.58,a.x);
   c+=hot*.68*band(a.z-2.878,104.)*step(a.x,.171);
   c+=hot*.51*band(a.z-2.817,43.)*step(a.x,.187);
   c+=hot*.54*band(a.z-2.31,8.)*band(a.x-.236,12.);
   // A compressed reflection of the three lenses below the visor.
   float pane=smoothstep(1.08,1.134,obj.y);
   vec2 uv=vec2(obj.x-.235*v.x,obj.z-.857+.058*v.y);
   float housing=band(length(uv*vec2(.4,1.)),8.);
   c*=1.-.81*housing*pane;
   c+=hot*.28*band(uv.y-.092,73.)*band(uv.x,3.8)*pane;
   for(int i=-1;i<=1;i++){
     vec2 lens=uv-vec2(float(i)*.165,0.);
     float d=length(lens*vec2(1.,.61));
     c+=(hot*(1.06*band(d,56.)+.11*band(d-.036,139.)+.14*band(d,13.))
         +vec3(1.,.69,.55)*band(d,102.))*pane;
   }
   c+=hot*.34*band(obj.z-2.391,58.)*step(.11,cos(obj.x*19.));
   c+=hot*.19*band(obj.z-2.694,36.);
   gl_FragColor=vec4(c,.706+.102*view*view+.235*sat(c.b));return;
 }
 if(id==5.)c=hot*(.58+.38*material.y)+vec3(.13,.02,.03)*grain;
 if(id==6.)c=vec3(1.,.237,.196)+vec3(.24,.82,.81)*pow(view,3.);
 if(id==7.){
   // Branching traces interrupted by contacts and patches of black lacquer.
   vec2 h=vec2(a.z*4.3+a.x*.83,(a.y+.257*a.z)*18.+a.x*3.);
   float rail=floor(h.y*.45);
   h.y+=1.14*abs(fract(h.x*.87)-.5)+1.09*abs(fract(h.x*1.94)-.5);
   float cell=hash(floor(h));
   float branch=band(fract(h.y+.28*abs(fract(h.x*2.)-.5))-.644,42.);
   float line=band(fract(h.y)-.42,25.)+.62*band(fract(h.y+.172)-.42,47.);
   line+=branch*step(.45,hash(vec2(floor(h.x*3.),rail)));
   float nodes=step(.934,hash(floor(q*133.)))*smoothstep(.31,.45,abs(fract(h.y)-.39));
   float charge=.79+.21*sin(a.z*9.+time*1.7);
   c=c*.46+hot*(line*(.21+1.04*cell*cell)+.63*nodes)*(.45+.55*grain)*charge;
 }
 if(id==8.){
   vec2 px=floor(obj.xy*vec2(89.,124.));
   float pulse=.12+.88*band(fract(a.x*2.-time*.43)-.5,6.);
   float level=step(.51,hash(px));
   float scan=band(fract(obj.y*15.)-.5,8.);
   c=c*.13+hot*(pulse+.23)*(.087*level+.186*scan+.35*scan*level);
 }
 if(id==9.){
   vec2 h=fract(q*49.)-.5;
   c*=.18+.54*smoothstep(.26,.39,length(h));
 }
 if(id==10.){
   float radius=length(a.xy-vec2(1.74,-.073));
   float phase=atan(obj.y+.073,a.x-1.74);
   float spill=.48+.41*cos(phase*3.+radius*8.-time*.54);
   float arc=pow(sat(.5+.5*cos(phase-.28)),7.);
   c=c*.32+hot*((.026+.14*material.y*material.y)*spill+.092*band(radius-.192,31.));
   c+=vec3(1.46,.18,.058)*arc*band(radius-.154,29.);
   c+=vec3(.68,.093,.026)*arc*band(radius-.188,176.);
   c+=hot*.34*band(radius-.367,156.)*spill+.073*hot*spill;
   c+=hot*band(radius-.334,8.)*(.041+.24*pow(material.y,5.))*spill;
 }
 if(id==11.) {
   vec2 disc=a.xy-vec2(1.74,-.073);
   float d=length(disc);
   c=hot*(.031+.37*band(d-.098,77.))*(.87+.13*sin(time*4.));
    float crescent=band(length(disc+vec2(.053,.013))-.122,56.);
    c+=vec3(3.53,.96,.49)*crescent*sat(12.*disc.x);
    c+=vec3(.221,.049,.013)*band(d-.066,128.);
 }
 if(id==12.) c=vec3(1.,.67,.58);
 if(id==13.) c=hot*.237;
 if(id==14.){
   // Measured in the local basis of the dish.
   vec3 axis=normalize(vec3(.375,.916,.11));
   vec3 right=normalize(cross(vec3(0.,1.,0.),axis));
   vec3 local=obj-vec3(.97,1.726,-1.569);
   vec2 xy=vec2(dot(local,right),dot(local,cross(axis,right)));
   float phase=atan(xy.y,xy.x)-time*.85;
   float sweep=pow(sat(cos(phase)),125.);
   float bearing=band(fract(length(xy)*12.)-.5,13.);
   c=c*.4+hot*(sweep*.148+.085*bearing+.055*sweep*bearing);
 }
 if(id<4.||id==9.){
   float jet=length(a.xy-vec2(1.74,-.073));
   // Reflected red light on the engine lip, and soft contact shadows
   // where the instrument racks overhang the armor.
   float occlusion=exp(-6.*length((a-vec3(1.65,.67,-.58))*vec3(1.,2.,1.)));
   occlusion+=exp(-4.*length((a-vec3(.08,1.,-.16))*vec3(.68,1.,1.)));
   float race=length(vec2(obj.x,obj.z-.154));
   float underHead=(1.-smoothstep(.27,.535,race))*band(obj.y-1.206,21.);
   float underCap=band(a.x-1.13,5.)*band(a.y-.904,8.)*band(a.z-.53,1.4);
   c*=.84-.55*occlusion;
   c*=1.-.72*sat(underHead+underCap);
   c+=hot*.128*band(race-.282,48.)*band(obj.y-1.212,27.);
   float pivot=band(race-.133,66.)*band(a.y-1.286,16.);
   float stand=band(a.x-.989,7.)*band(a.z+1.43,4.)*band(a.y-1.37,5.);
   float graze=pow(1.-view,2.);
   c+=vec3(.47,.469,.561)*(pivot+stand)*(.16+.57*graze+.27*sat(-n.x));
   c+=vec3(.39,.37,.48)*graze*band(a.y-1.38,6.)*band(a.z+1.45,5.);
   c+=hot*.11*band(a.y-1.329,36.)*band(a.x-.178,11.)*band(a.z-.302,8.);
   c+=vec3(.47,.442,.5)*edge*(.039+.22*grain)*(.27+.49*sun+fres);
   c+=vec3(.6,.58,.64)*score*edge*(.29+sun*.62);
   c+=vec3(.43,.415,.5)*light*edge*(.21+spun*.32);
   c+=vec3(.61,.51,.5)*pow(sat(dot(r,normalize(vec3(-.26,.877,-.4)))),121.)*(.91+.21*grain);
   // Red from the running lights grazes the surrounding black paint.
   c+=hot*.43*band(a.x-.282+mix(.892,.394,step(3.122,a.z))*(a.z-3.122),23.)*band(a.z-3.122,2.3)*smoothstep(-.31,.06,a.y);
   c+=hot*.162*band(a.y-.662,15.)*band(a.z-1.585,11.)*band(a.x-1.74,3.);
   c+=hot*.16*band(a.y-.01,6.)*band(a.z-2.063,6.);
   c+=hot*.16*band(a.x-1.8,4.)*band(a.z+.15,6.)*band(a.y-.813,11.);
   if(a.z>3.43&&a.x<.103)c+=hot*.57*band(a.y+.458,10.);
   c+=.022*(spun-.5)*(.22+sun);
   float falloff = 1.-smoothstep(.0,.49,abs(a.x-.83));
   float shade = falloff*band(a.y-.695,5.)*smoothstep(2.,2.9,2.9-a.z);
   shade+=.63*band(a.x-1.74,5.)*band(a.y-.68,9.)*band(a.z+.33,2.4);
   c*=1.-.54*sat(shade);
   c+=vec3(.58,.5,.48)*band(r.y-r.x*.16-.61,28.)*sat(-n.x)*sat(sun+.3);
   c+=vec3(.022,.018,.019)*(grain-.5)*(.25+sun);
   c+=vec3(.97,.78,.8)*band(r.y+.218*r.x-.43,54.)*sat(-r.z+.04);
   c+=hot*.09*band(jet-.616,21.)*(band(a.z-1.76,11.)+band(a.z+2.11,14.));
   c+=hot*(.17*band(jet-.55,15.)*(band(a.z-1.76,11.)+band(a.z+2.13,12.)));
   // Cool grazing light along upward-facing bevels. Break its reflection
   // at the seams with fine, directionally brushed grain.
   float brush=.78+.15*grain+.19*spun;
   float bevel=id==3.?1.:edge;
   vec3 silver=vec3(.98,.959,1.086);
   // Gentle reflected fill at normal incidence so the plan view retains panel detail.
   if(id<2.)c+=silver*brush*(.051+.024*material.y)*smoothstep(.8,1.,view)*(.6+.4*smoothstep(.19,.58,a.y));
   float key=pow(sat(dot(n,normalize(vec3(.309,.91,.29)))),12.);
   c+=silver*bevel*brush*sun*sun*(.049+.29*key);
   float cap=band(a.x-1.084+.283*(a.z-2.07),6.)*band(a.y-.352,6.)*band(a.z-2.07,2.);
   float glint=band(a.y+.228,8.)*band(a.z-2.519,3.6)*band(a.x-.837,6.);
   if(id==1.)c+=silver*brush*(.245*cap+.33*glint);
   if(id==3.)c+=silver*brush*(.381*cap+.63*glint);
   if(id==3.&&a.y>1.15){
     float aerial=smoothstep(1.16,1.42,a.y)*(1.-smoothstep(.62,.96,a.x));
     c+=silver*(.083+.41*pow(1.-view,2.))*smoothstep(1.15,1.69,a.y);
     c+=silver*aerial*(.079+.29*sat(-n.x));
   }
   float cheek=band(a.x-.883+.522*(a.z-2.283),4.)*band(a.z-2.248,1.83);
   float prow=band(a.x-.3,3.6)*band(a.z-3.13,4.);
   float inlet=band(jet-.647,15.)*band(a.z-1.786,9.);
   c+=silver*brush*sun*(cheek*.24+.126*prow+.37*inlet)*(.51+key+bevel)*smoothstep(-.29,.18,a.y);
   c+=silver*brush*sun*band(a.x-1.085,6.)*band(a.y-.839,6.)*band(a.z-.28,2.)*.556;
   if(id==1.)c+=silver*brush*band(a.x-1.12,6.)*band(a.y-.832,6.)*band(a.z-.39,2.)*.14;
   c+=silver*brush*bevel*band(a.y-1.19,2.)*sun*.112;
   // Backlight catches the outside of the intake and the wing root.
   c+=silver*.46*band(a.x-2.171,12.)*band(a.z-1.75,10.)*band(a.y-.396,12.)*(bevel+.5);
   c+=hot*.22*band(a.x-2.33,8.)*band(a.z-1.184,4.)*band(a.y+.355,10.);
   c+=hot*.17*band(a.x-1.739,7.)*band(a.z-1.742,6.)*band(a.y-.531,18.);
   c+=hot*.082*band(a.y+.065,8.)*band(a.z-2.11,2.);
 }
 // Keep the recesses near black even beside the red filaments.
 if(id<4.)c=pow(max(vec3(0.),c),vec3(1.19))*1.17;
 gl_FragColor=vec4(max(vec3(0.),c),1.);
}

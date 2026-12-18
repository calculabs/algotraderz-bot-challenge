// Panoramas are sampled in window space. In Explore the view direction
// follows the camera while the window ribs move with the nearer structure.
uniform vec3 outlook; // previous scene, selected scene, crossfade

mat2 spin2(float a){
 float c=cos(a),s=sin(a);
 return mat2(c,s,-s,c);
}
vec2 cellSeed(vec2 id){
 vec3 p=fract(id.xyx*vec3(.1031,.1030,.0973));
 p+=dot(p,p.yzx+33.33);
 return fract((p.xx+p.yz)*p.zy);
}
float sparks(vec2 p,float density,float seed){
 vec2 uv=p*density;
 vec2 id=floor(uv);
 vec2 star=cellSeed(id+seed);
 vec2 d=fract(uv)-.1-.8*star;
 float k=pow(star.x,7.);
 float r=length(d);
 float pulse=.86+.14*cos(clock*(.65+star.y)+TAU*star.x);
 float halo=exp(-r*15.);
 float core=exp(-r*r*1100.);
 float rays=exp(-min(abs(d.x),abs(d.y))*130.-r*10.);
 return k*pulse*(core+.29*halo+.66*rays*k*k*k);
}
vec3 stardust(vec2 p){
 vec3 field=texture2D(galaxy,vec2(.5+.226*p.x,.65+p.y)).rgb;
 return vec3(.005,.009,.041)+field*vec3(.36,.44,.61)
    +vec3(.54,.76,1.)*(sparks(p,48.,12.)*.92+sparks(p,19.,2.4)*1.55);
}
// Recompose for a narrow phone or a shallow window without stretching
// individual planets, disks or bells. Keep the focal points below the toolbar.
vec2 framed(vec2 p,vec2 center,vec2 stretch){
 float phone=smoothstep(1.25,3.,stretch.x);
 center.y=mix(center.y,.054+.29*center.y,phone);
 return (p-center/stretch)*max(stretch.x,stretch.y);
}
// Translucent ribbons spiral around a slowly travelling wave. Fine striations
// and moving points of light run along the flow rather than across the glass.
vec3 tide(vec2 p){
 float t=clock*.14;
 vec3 col=stardust(p)*.78;
 float base=.118+.04*sin(p.x*5.+t)+.018*cos(p.x*14.-t);
 float n=mist(vec2(p.x*3.-t*.3,p.y*6.+t*.1));
 col+=vec3(.04,.26,.61)*n*n+vec3(.015,.17,.22)*exp(-abs(p.y-base)*12.);
 for(int i=0;i<3;i++){
   float k=float(i);
   float x=p.x*6.+k*1.84+t;
   float curl=.045*sin(x)+.013*sin(2.61*x-.8*t);
   float y=p.y-base-curl-.028*(n-.5);
   float d=mist(vec2(2.*p.x-t*.45+k*15.,y*20.+k));
   float density=mist(vec2(p.x*9.-t*.6,y*52.+11.*k)+d*1.4);
   y+=.018*(density-.5);
   float edge=y+.019*(d-.5);
   float ray=sin(x*6.+density*4.+17.*d+y*123.)*.5+.5;
   float wisps=pow(.5+.5*sin(29.*d+128.*y+5.*n+t),5.);
   col+=vec3(.2,.62,.87)*(.26*wisps+.065)*exp(-abs(edge)*16.)*density;
   float lobe=exp(-abs(edge)*(edge>0.?34.:100.));
   float thread=exp(-abs(edge)*410.)+.3*exp(-abs(edge-.004)*750.);
   vec3 tint=mix(vec3(.19,.32,1.),vec3(.025,1.,.78),.5+.5*sin(x*.67+1.8*d));
   float shimmer=(.16+density*density*1.85)*(.66+.34*cos(1.4*x));
   col+=tint*shimmer*((.55+ray*.45)*lobe+.82*thread);
   col+=vec3(.5,1.,.82)*sparks(vec2(p.x-.015*t,y*1.3),64.,k*17.)*lobe*2.6;
 }
 return col;
}
vec3 rose(vec2 p,vec2 stretch){
 float t=.015*clock;
 vec2 q=vec2(p.x*2.,p.y*3.+.35*sin(4.*p.x+t));
 float a=mist(q+vec2(t,19.)),b=mist(q*2.3+a*1.58-vec2(t,6.));
 float f=mist(3.*q+vec2(b,a)*2.3);
 float rim=abs(f-.56);
 vec3 col=stardust(p)+vec3(.13,.12,.43)*b;
 col+=mix(vec3(.33,.05,.49),vec3(.97,.17,.37),a)*smoothstep(.22,.76,b+.25*a)*(.18+f*f*1.25);
 col+=vec3(1.,.5,.23)*(.25*exp(-rim*30.)+.4*f)*smoothstep(.42,.73,b);
 col*=.38+.71*smoothstep(.21,.52,f);
 vec2 d=framed(p,vec2(.318,.082),stretch);
 float r=length(d),radius=.108;
 float l=dot(d/max(r,.0001),vec2(-.84,.54));
 float sun=length(d-vec2(-.099,.066));
 col+=vec3(1.,.46,.28)*1.3*exp(-28.*sun);
 vec2 u=spin2(-.27)*d;
 float ring=length(u*vec2(1.,5.2));
 float bands=smoothstep(.127,.139,ring)*(1.-smoothstep(.196,.204,ring));
 float strips=.33+.26*cos(ring*460.)+.12*sin(ring*1700.);
 vec3 rings=vec3(1.,.61,.54)*(strips*bands+.55*lineGlow(ring-.215,.0012));
 if(u.y>0.)col+=rings;
 float light=smoothstep(.09,1.,l);
 vec3 globe=mix(vec3(.017,.012,.07),vec3(.23,.064,.24),.5+.5*l)*(.23+.6*pow(r/radius,2.));
 globe+=vec3(1.,.35,.27)*light*exp(-abs(r-radius)*130.);
 col=mix(col,globe,1.-smoothstep(radius-.001,radius,r));
 col+=vec3(1.,.56,.41)*(.14+light)*(.9*lineGlow(r-radius,.0017)+.42*lineGlow(r-radius,.012));
 if(u.y<=0.)col+=rings;
 return col;
}
// A drifting bell and trailing strands are driven by the same contraction.
vec3 medusa(vec2 p,float phase,vec3 tint){
 if(abs(p.x)>2.35||p.y>1.16||p.y< -4.1)return vec3(0.);
 float t=clock*.79+phase;
 p+=vec2(.11*cos(t*.33),.16*sin(t*.67));
 p=spin2(.19*sin(t*.46)+.22)*p;
 p.x*=1.+.083*sin(t*1.47);
 float radius=length(p*vec2(1.,1.35));
 float a=atan(p.y*1.35,p.x);
 float hem=p.y+.08+.075*cos(10.*p.x+t);
 float edge=max(radius-1.,-hem);
 float veil=1.-smoothstep(-.03,.015,edge);
 float lace=pow(abs(cos(9.*a+.37*sin(t)+radius*1.3)),10.);
 float beads=pow(abs(cos(22.*p.x)),5.);
 float cap=veil*(.19+.42*radius*radius+.4*lace+.17*cos(18.*radius+t));
 float glow=exp(-abs(edge)*5.);
 vec3 col=tint*(cap*.84+.38*glow+.87*exp(-abs(edge)*42.));
 col+=vec3(.6,.97,1.)*(.5+beads)*exp(-abs(hem)*13.)*veil;
 float depth=max(0.,-p.y);
 float trail=smoothstep(-.1,.17,-p.y)*(1.-smoothstep(1.,3.8,depth));
 float wake=p.x+.21*depth*sin(depth*2.6-t)+.16*sin(3.*depth-t);
 for(int i=0;i<9;i++){
    float k=float(i)-4.;
    float x=wake-(k*.17+.115*sin(3.*depth+t+k))*(1.-.13*depth);
    float pulse=.53+.47*sin(9.*depth+2.*k-t*2.);
    col+=tint*trail*exp(-abs(x)*35.)*(.36+.64*pulse)*(1.-smoothstep(1.1+.53*sin(k),3.44+.43*sin(k),depth));
 }
 return col;
}
vec3 drifters(vec2 p,vec2 stretch){
 float t=clock*.012;
 float veil=mist(vec2(p.x*4.+t,p.y*5.)+mist(p*3.+t));
 vec3 col=stardust(p)*.68+vec3(.085,.25,.53)*veil*veil;
 col+=vec3(.27,.06,.42)*pow(.5+.5*cos(p.x*9.+veil*4.+t),4.)*veil;
 col+=vec3(.21,1.,.85)*sparks(p+vec2(.24*t,-t),30.,11.)*.74;
 col+=medusa(framed(p,vec2(-.425,.127),stretch)/.052,2.,vec3(.15,.87,1.));
 col+=medusa(framed(p,vec2(-.245,.088),stretch)/.022,7.,vec3(.64,.41,1.));
 col+=medusa(framed(p,vec2(.38,.125),stretch)/.042,13.,vec3(.72,.28,1.));
 col+=medusa(framed(p,vec2(.505,.102),stretch)/.029,19.,vec3(.12,.78,1.));
 col+=medusa(framed(p,vec2(.244,.065),stretch)/.016,4.,vec3(.5,.48,1.));
 return col;
}
vec3 panorama(float id,vec2 p,float span){
 if(id<.5)return sunset(p);
 // Keep the main features framed in the shallow Launch window and on phones.
 vec2 stretch=vec2(max(1.,.77/span),1.+smoothstep(.1,.5,bays.z)*(1.-walkEye.w)*1.18);

 // Place a different grouping in each quadrant. Feather adjacent fields
 // across a narrow overlap, including the point where longitude wraps.
 if(span>3.){
   float sector=floor(p.x*4./TAU+.5);
   p.x-=sector*TAU*.25;
   float side=sign(p.x);
   vec3 color=vec3(0.);
   float fade=.5*smoothstep(.66,.785398,abs(p.x));
   for(int j=0;j<2;j++){
     if(j==1&&fade<=0.)break;
     float k=mod(sector+float(j)*side,4.);
     vec2 q=vec2(p.x-float(j)*side*TAU*.25,p.y);
     q.x=q.x*(1.+.12*sin(k*3.))*(mod(k,2.)<.5?1.:-1.)+.085*sin(k*7.);
     q.y+=.021*sin(k*4.);
     vec3 cloud=id<1.5?tide(q):id<2.5?rose(q,vec2(1.)):drifters(q,vec2(1.));
     color+=cloud*(j==0?1.-fade:fade);
   }
   return color;
 }
 if(id<1.5)return tide(p*stretch);
 if(id<2.5)return rose(p,stretch);
 return drifters(p,stretch);
}
vec3 spill(float id){
 if(id<.5)return vec3(.6,.17,.33);

 if(id<1.5)return vec3(.05,.91,.75);
 if(id<2.5)return vec3(1.,.25,.4);
 return vec3(.15,.63,1.);
}
vec3 windowLight(){
 return mix(spill(outlook.x),spill(outlook.y),outlook.z);
}

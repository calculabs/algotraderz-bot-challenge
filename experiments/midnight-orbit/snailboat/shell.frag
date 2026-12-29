precision highp float;
varying vec2 param;
uniform vec3 motion;
varying vec3 P;
#ifdef LIGHTS
varying vec3 tint;
varying float strength;
#else
varying vec3 N,local;
#endif
float sat(float x){return clamp(x,0.,1.);}
float sq(float a){return a*a;}
float beam(float a,float w){return exp(-sq(a/w));}
float hash(vec2 a){
 vec3 p=fract(a.xyx*.1031);
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
float noise(vec2 p){
 vec2 i=floor(p),w=fract(p);
 w=w*w*(3.-2.*w);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),w.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),w.x),w.y);
}
float clouds(vec2 q){
 return .5*noise(q)+.28*noise(q*2.27)+.14*noise(q*5.68)+.08*noise(q*12.1);
}
vec3 studio(vec3 r){
 vec3 white=vec3(1.,.952,.86);
 float k=sat(dot(r,normalize(vec3(-.5,.73,.44))));
 float v=sat(dot(r,normalize(vec3(.58,.73,-.32))));
 vec3 c=white*(1.85*pow(k,28.)+1.85*pow(k,192.))+
   vec3(.5,.86,1.)*(.78*pow(v,9.)+1.5*pow(v,105.));
 c+=white*(.85*beam(r.y+.32*r.x-.44,.082)+.32*beam(r.y+.32*r.x-.57,.024));
 c+=vec3(1.,.57,.26)*.91*beam(r.y-.21*r.x+.53,.076);
 c+=vec3(1.,.25,.56)*.76*beam(r.x-.44*r.y-.88,.08);
 c+=vec3(.48,.75,1.)*beam(r.x+.84-.11*r.z,.044);
 return c;
}
vec3 spectrum(float t){return .55+.45*cos(6.28*t+vec3(0.,2.1,4.2));}
void main(){
 #ifdef LIGHTS
 float d=length(param);
 gl_FragColor=vec4(tint,strength*(.69*beam(d,.39)+.31*beam(d,.65)));
 #else
 int m=int(param.x+.5);
 float u=param.y, boost=motion.z, t=motion.y;
 vec3 p=local,V=normalize(-P),n=normalize(N);
 if(dot(n,V)<0.)n=-n;
 float edge=pow(1.-sat(dot(n,V)),2.6);
 vec2 q=p.xy+vec2(.39,-.57)*p.z;
 float grain=hash(floor(q*447.));
 float patina=clouds(q*36.);
 vec3 r=reflect(-V,n);
 float key=sat(dot(n,normalize(vec3(-.67,.78,.52))));
 float back=sat(dot(n,normalize(vec3(.62,.47,-.38))));
 vec3 light=studio(r+.023*(patina-.5));
 vec3 base=vec3(.83,.442,.113), add=vec3(0.);
 float gloss=.57, alpha=1.;
 if(m==0||m==16){
   float tarnish=.64+.37*patina+.17*grain;
   base=vec3(.93,.51,.154)*tarnish;
   vec3 env=light*vec3(1.,.82,.46)+vec3(.41,.24,.115)*beam(r.y+.15,.27);
   vec3 c=base*(.25+.59*key+.23*back+.125*r.y)*(.73+.27*cos(7.*r.y+2.*r.x))+env*.88;
   c+=edge*vec3(.96,.48,.172)*.67;
   c+=vec3(.88,.32,.12)*.12*boost;
   gl_FragColor=vec4(c,1.);return;
 }
 if(m==3){
   // Adapt Aevum's roof interference and warm grazing reflections to the curved shell.
   vec2 sheet=vec2(.72*p.x+.35*p.z,1.28*p.y+.47*p.z);
   float w=noise(sheet*1.55)+.38*noise(3.67*sheet)+.18*noise(9.2*sheet);
   float swirl=noise(vec2(6.*w+sheet.y,sheet.x*1.9))+.25*noise(19.*sheet+w*4.);
   float phase=dot(n,V)*8.+swirl*3.+w*5.+p.y;
   vec3 opal=.5+.5*cos(phase+vec3(.62,2.26,3.78));
   vec3 warm=vec3(1.,.711,.397);
   float sun=dot(n,normalize(vec3(-.55,.73,.56)));
   vec3 c=mix(vec3(.27,.306,.396),vec3(.78,.774,.82),sat(.48+.53*sun+.14*r.x));
   c+=(opal-.5)*(.03+.079*swirl)+light*(.15+.27*edge)+warm*.055*swirl;
   // Let the pearl's interference colors travel around the whorl under power.
   float band=6.283185*u-.42*t+1.32*w+.91*swirl+1.6*dot(n,V);
   vec3 fire=.5+.5*cos(band+vec3(.85,3.07,4.52));
   vec3 tint=mix(vec3(.39,.34,.77),vec3(1.36,1.29,1.37),fire);
   float flash=beam(sin(band+.43*phase),.19);
   c+=boost*(min(c,vec3(.77))*(tint-1.)+.096*opal+.064*flash*fire);
   c+=.059*noise(sheet*48.)*opal+.019*noise(223.*sheet);
   c+=edge*vec3(.13,.13,.14);
   c=.27*c+.73*(1.-exp(-c*c*1.65));
   c+=vec3(.94,.88,.8)*(.115*beam(r.y-.48*swirl-.37,.068)+.08*beam(r.y-.48*swirl-.33,.019));
   c+=warm*(.21*pow(sat(-r.x+.07),8.)+.078*pow(swirl,5.));
   // Sea-glass reflections pick up the mint vinyl in the lenses.
   float underside=1.-smoothstep(-1.46,-.38,p.y);
   float rim=beam(p.y+1.18+.12*swirl-.1*p.x,.16);
   c=mix(c,c*vec3(.49,1.03,1.)+vec3(.024,.144,.115),underside*.66);
   c+=vec3(.23,.87,.74)*rim*(.13+.2*edge+.18*boost);
   float seam=min(u,1.-u);
   c*=1.-.45*beam(seam,.045);
   c+=vec3(.09,.25,.34)*boost*(beam(seam-.06,.038)+.44*beam(fract(u-t*.12)-.54,.15));
   gl_FragColor=vec4(c,1.);return;
 }
 if(m==2){
   base=vec3(1.,.905,.76)+.17*spectrum(patina+edge);
   gloss=.53;
 }else if(m==8||m==14||m==9){
   float thread=.5+.5*sin(q.x*496.+sin(q.y*299.)*1.5);
   float stripes=u+.019*sin(q.x*2.7)+.009*sin(q.y*7.)+.009*(grain-.5);
   float f=fract(stripes*3.7);
   float stitch=step(.5,sin(q.x*161.+q.y*65.));
   base=vec3(.082,.048,.053);
   if(f<.13||f>.936)base=vec3(.959,.788,.548);
   if(f>.18&&f<.38)base=vec3(.434,.237,.078)+.34*stitch;
   if(abs(f-.68)<.034||abs(f-.82)<.028)base=vec3(.92,.64,.312);
   if(m==9)base=vec3(1.,.916,.794);
   base*=.69+.34*grain+.18*thread+.12*patina;
   gloss=.041;
   add=vec3(.89,.724,.497)*edge*(.32+.42*grain);
   if(m!=9 && f>.44&&grain>.96)add+=.47*vec3(1.,.69,.23);
 }else if(m==10){base=vec3(.055,.023,.041);gloss=.41;}
 else if(m==13){
   // Plum shadow and a small coral tongue revealed as the jaw drops.
   float x=p.x;
   vec3 c=mix(vec3(.17,.028,.082),vec3(.028,.006,.058),smoothstep(.05,.76,u));
   float tip=.37-.99*x*x-.043*beam(x+.025,.115);
   float tongue=smoothstep(1.09,1.21,-p.z)*(1.-smoothstep(tip-.016,tip+.016,u));
   c=mix(c,mix(vec3(.68,.068,.21),vec3(1.,.36,.49),smoothstep(.02,.31,u)),tongue);
   c*=.57+.43*smoothstep(.015,.13,u);
   c+=vec3(.22,.9,.86)*.59*beam(u-.044,.035)*beam(x-.14,.52);
   gl_FragColor=vec4(c,1.);return;
 }
 else if(m==11){
   base=vec3(.065,.57,1.)*(.54+.65*grain);gloss=.4;
   add+=vec3(.52,.83,1.)*(step(.899,grain)+edge*.42);
 }else if(m==12){
   // Project the record into each curved lens in the head's own coordinates.
   float x=.625*(p.x+2.86)+.781*p.z;
   float dx=abs(x)-.596;
   vec2 disc=vec2(sign(x)*dx,(p.y+.198-.19*dx)*1.21)/.421;
   float radius=length(disc), px=max(fwidth(radius),.001);
   float spin=.78*t;
   vec2 wax=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*disc;
   vec2 ray=disc/max(.001,radius);

   // Marbling turns with the record, while light fans move across the grooves.
   float ripple=clouds(3.2*wax+clouds(wax*2.8)*1.7);
   float angle=.37+.51*r.x+.18*sin(t*.67)+.24*(ripple-.5);
   float fan=dot(ray,vec2(-sin(angle),cos(angle)));
   vec3 prism=spectrum(.45*ripple+.58*radius+.63*fan+.079*t+.22*r.y);
   float sheen=beam(fan,.32)+.39*beam(fan+.34,.039)+.64*beam(abs(fan)-.94,.064);
   float tracks=smoothstep(.463,.478,radius)*(1.-smoothstep(.951,.966,radius));
   float grooves=cos(radius*345.)*(1.-smoothstep(.006,.017,px));
   // Broaden subpixel track divisions and conserve their contrast at a distance.
   float width=max(.052,px*6.);
   float breaks=beam(fract(radius*10.3)-.5,width)*(.052/width);
   vec3 vinyl=mix(vec3(.007,.042,.088),vec3(.197,.83,.68),ripple);
   vinyl*=.54+tracks*(.41+.115*grooves-.42*breaks);
   vinyl+=prism*(.19+.23*boost)*(.52+sin(radius*32.+ripple*9.)*.29);
   vinyl+=sheen*(.23*vec3(.52,1.,.89)+prism*(.41+.25*boost))*(1.+.18*grooves);
   vinyl+=vec3(.71,1.,.92)*(.35*beam(fan,.058)+.42*beam(radius-.981,.009));
   vinyl*=1.-.48*beam(radius-.459,.008)-.46*beam(radius-.966,.011);

   // Glossy midnight pupils. The catchlights follow the view, independent of the spinning wax.
   float pupil=1.-smoothstep(.376-px,.376+px,radius);
   vec2 eye=disc/.376;
   vec2 glint=eye-vec2(-.34,.39)+.19*r.xy;
   vec3 iris=vec3(.009,.005,.031)+vec3(.046,.046,.12)*sq(eye.y);
   iris+=vec3(.052,.32,.37)*beam(length(eye)-.82,.14)*sat(-eye.y+.22*eye.x);
   iris+=vec3(.19,.21,.37)*beam(length(glint),.39);
   iris+=vec3(.86,.98,1.)*(1.64*beam(length(glint),.185)
        +1.32*beam(length(glint-vec2(.345,-.08)),.081));
   vinyl=mix(vinyl,iris,pupil);
   vec3 glass=vec3(.063,.014,.148)+vec3(.24,.04,.33)*sq(u);
   vec3 c=mix(glass,vinyl,(1.-smoothstep(1.-px,1.+px,radius))*(1.-.62*pow(u,5.)));
   c+=(.26*light+vec3(.34,.45,.63)*edge)*(1.-.86*pupil);
   gl_FragColor=vec4(c,1.);return;
 }else if(m==7||m==15){
   vec2 w=p.xy*vec2(.94,2.8)+p.z*vec2(.4,1.1);
   if(m==15)w+=vec2(-t*.79,.24*sin(p.x*2.-t));
   if(m==7)w*=vec2(1.3,.34);
   float a=clouds(w);
   float b=clouds(w*vec2(2.,3.7)+a*2.5);
   vec3 film=spectrum(.37*a+.48*b+.26*edge+.095*t);
   base=mix(vec3(.013,.154,.244),vec3(.217,.74,.722),.31*b+.69*a);
   if(m==15)base=mix(base,film,.28*smoothstep(.33,.79,b)+.36*edge);
   vec3 speck=floor(p*98.);
   float fleck=hash(speck.xy+speck.z*vec2(.71,.39));
   add=vec3(.97,.72,.25)*step(.981,fleck)*.58;
   add+=film*edge*.4+vec3(.19,.75,.8)*.136*beam(b-.64,.038);
   if(m==15){
     alpha=(.67+.27*edge)*(1.-smoothstep(.64,1.,u));
     add+=film*.164*beam(b-.56,.018)+film*.127*boost;
   }
   else add+=vec3(.062,.113,.091);
   // Intersect the foot with little spheres so the bubbles stay round underneath.
   vec3 cell=p*2.75;
   vec3 voxel=floor(cell);
   vec2 id=voxel.xy+voxel.z*vec2(5.17,11.39);
   float seed=hash(id);
   vec3 offset=vec3(hash(id+3.),hash(id+7.),hash(id+13.))-.5;
   vec3 bubble=(fract(cell)-.5+.31*offset)/(.14+.18*seed);
   vec2 uv=bubble.xy;
   float d=length(bubble);
   if(m==7){
     vec2 cheek=vec2(abs(.625*(p.x+2.86)+.781*p.z),p.y);
     uv=(cheek-vec2(.718,-1.063))/.137;
     d=length(uv);
   }
   if(d<1.1 && (m==7||seed>.47)){
     vec3 iridescence=spectrum(.43*uv.x+.38*uv.y+.1*t+seed);
     add+=iridescence*.44*beam(d-.9,.115)+vec3(.86,.97,1.)*.68*beam(length(uv+vec2(.42,-.56)),.2);
     base*=.88+.12*smoothstep(.5,.97,d);
   }
   gloss=.24;
 }
 vec3 c=base*(.44+.61*key+.26*back+.081*n.y)+add+gloss*light;
 c+=edge*(vec3(.43,.74,.884)*.35+vec3(.64,.124,.25)*back);
 gl_FragColor=vec4(c,alpha);
 #endif
}

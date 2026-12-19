// Invert the formation's right-handed view transform for each camera ray.
uniform vec4 viewTurn; // cos/sin of yaw and pitch
uniform vec3 viewLens; // focal length, original pivot distance, orbit radius
vec3 worldRay(vec3 v) {
  float z = viewTurn.z*v.z - viewTurn.w*v.y;
  return vec3(viewTurn.x*v.x-viewTurn.y*z,
              viewTurn.z*v.y+viewTurn.w*v.z,
              viewTurn.y*v.x+viewTurn.x*z);
}

// Signed miss distance, nearest hit depth, and surface normal for a sphere.
float sphere(vec3 d,vec3 center,float radius,out float edge,out vec3 n) {
  float along=dot(d,center);
  vec3 closest=d*max(0.,along)-center;
  float h=length(closest);
  edge=(h-radius)/max(1.,along);
  float reach=sqrt(max(0.,radius*radius-h*h));
  n=normalize(closest-d*reach);
  return along-reach;
}
vec3 deepSky(vec3 d) {
  float lon=atan(d.x,-d.z), lat=asin(clamp(d.y,-1.,1.));
  // A continuous wrap, including the meridian directly behind the formation.
  float u=abs(mod(.5+lon/3.14159265+1.,2.)-1.);
  float v=.5+.9*lat+.17*sin(lon*2.)*sin(lon);
  vec3 sky=texture2D(galaxy,vec2(u,v)).rgb;
  sky*=smoothstep(.39,.5,v)*(1.-smoothstep(.9,1.,v));
  vec2 dustUV=vec2(d.x*3.-d.z,d.y*6.+d.z*2.);
  float wisps=mist(dustUV*2.);
  float ribbon=abs(d.y+.28*d.x+.14*d.z+.28*(wisps-.5));
  vec3 gas=mix(vec3(.015,.29,.51),vec3(.48,.087,.41),.5+.5*d.x);
  sky+=vec3(.007,.012,.04)+gas*exp(-ribbon*6.)*wisps*wisps;
  // Spiral galaxy in the far hemisphere, tilted toward the viewer.
  vec3 axis=normalize(vec3(-.59,.17,.83));
  if(dot(axis,d)>.84){
    vec3 right=normalize(cross(axis,vec3(0.,1.,0.)));
    vec2 q=vec2(dot(right,d),dot(cross(right,axis),d));
    q=mat2(.93,.37,-.37,.93)*q;
    q.y*=2.4;
    float r=length(q);
    float arms=.5+.5*cos(2.*atan(q.y,q.x)+22.*sqrt(r)+wisps*4.);
    sky+=vec3(.28,.54,1.)*exp(-r*12.)*(.32+arms*mist(q*96.)*3.);
    sky+=vec3(1.,.64,.48)*1.5*exp(-r*54.);
  }
  // Pinpricks across the poles too. Use world coordinates to avoid seams.
  vec3 grid=d*330.;
  float star=noise(floor(grid.xy)+floor(grid.z)*vec2(19.,37.)+.5);
  sky+=vec3(.51,.73,1.)*smoothstep(.964,1.,star)*(1.-smoothstep(.025,.31,length(fract(grid)-.5)));
  return sky;
}
vec3 crescent(vec3 sky,vec3 d,vec3 c,float radius) {
  vec3 n;
  float edge;
  float hit=sphere(d,c,radius,edge,n);
  if(edge>.31||hit<0.) return sky;
  float sun=max(0.,dot(n,normalize(vec3(-.78,.37,-.51))));
  float rim=1.-sat(-dot(n,d));
  if(edge<.002){
    vec2 rock=vec2(n.x*.74+n.z*.2,n.y*1.5+.22*n.x)*9.;
    float cloud=mist(rock+mist(rock*.5)*2.);
    vec3 shade=vec3(.024,.025,.076)+vec3(.06,.035,.17)*rim*rim;
    vec3 lit=mix(vec3(.26,.26,.66),vec3(1.04,.8,1.),cloud);
    shade+=lit*pow(sun,.59)*(.64+cloud*.84);
    shade+=vec3(.6,.54,1.)*pow(rim,3.7)*(.32+sun);
    sky=mix(shade,sky,smoothstep(-.0007,.0007,edge));
  }
  sky+=vec3(.25,.26,.65)*(.45+sun)*(.24*exp(-abs(edge)*26.)+
       .48*exp(-abs(edge)*98.)+exp(-abs(edge)*820.));
  // A tilted annulus. Only its near half can occult the planet.
  vec3 normal=normalize(vec3(-.36,.92,.24));
  float den=dot(d,normal);
  if(abs(den)<.0001) return sky;
  float t=dot(c,normal)/den;
  if(t<0. || (edge<0. && t>hit)) return sky;
  vec3 q=(t*d-c)/radius;
  float h=length(q);
  float band=smoothstep(1.17,1.33,h)*(1.-smoothstep(1.91,2.05,h));
  float line=texture2D(noiseTex,vec2(h*.39,.33)).r;
  float gap=smoothstep(.015,.033,abs(h-1.68));
  vec3 frost=mix(vec3(.49,.54,.97),vec3(1.,.51,.64),smoothstep(-.4,1.72,-q.x));
  float density=(.12+.54*line+.19*sin(h*89.))*gap*band;
  density+=.38*exp(-abs(h-2.07)*180.)+.23*exp(-abs(h-1.15)*128.);
  return mix(sky,frost,density*mix(.15,.9,smoothstep(-.23,.83,-q.x)));
}
vec3 orbitSky(vec2 p) {
  vec3 eye=worldRay(vec3(0.,0.,viewLens.z))-vec3(0.,0.,viewLens.y);
  vec3 d=worldRay(normalize(vec3(p,-viewLens.x)));
  vec3 center=vec3(0.,-330.,-205.)-eye;
  vec3 n;
  float height;
  sphere(d,center,331.5,height,n);
  float da=d.x+min(.27,aspect*.215);
  float hot=exp(-abs(da)*6.)*smoothstep(0.,.7,-d.z);
  vec3 air=mix(vec3(.083,.42,1.),vec3(1.,.29,.59),hot);
  vec3 color;
  if(height<0.){
    float a=.401+.039*sin(orbit*2.);
    vec3 q=vec3(n.x,n.y*cos(a)-n.z*sin(a),n.y*sin(a)+n.z*cos(a));
    vec2 uv=vec2(atan(q.x,q.z)/TAU+.28+orbit,asin(clamp(q.y,-1.,1.))/3.141593+.5);
    vec3 raw=texture2D(earth,uv).rgb;
    float lights=smoothstep(.1,.84,raw.r);
    vec2 fogUV=vec2(uv.x*163.+clock*.035,uv.y*72.);
    float w=mist(fogUV*.27);
    float fog=mist(fogUV+vec2(w*6.,w*3.));
    vec3 sea=vec3(.006,.017,.055)+vec3(.04,.1,.21)*max(.0,raw.r-.035)+vec3(.014,.042,.12)*raw.b;
    sea+=vec3(1.04,.64,.31)*pow(lights,.88)+vec3(.1,.13,.16)*lights*lights;
    sea+=vec3(.55,.22,.074)*texture2D(earth,uv,2.6).r;
    color=mix(sea,vec3(.2,.33,.54)*(.47+.53*w),.65*smoothstep(.44,.85,fog));
    color+=air*(.53+.19*w)*exp(height*10.2);
    color*=.78+.22*smoothstep(-.48,-.04,height);
  } else {
    color=deepSky(d);
    vec3 moon=vec3(min(.307,aspect*.21),.214,-viewLens.x)*84.-eye;
    color=crescent(color,d,moon,min(.218,aspect*.28)*84.);
    color+=air*exp(-height*13.)*.28+vec3(.19,.073,.41)*exp(-height*5.4)*.43;
  }
  color+=air*(.84*exp(-abs(height)*87.)+.25*exp(-abs(height)*32.));
  color+=vec3(.65,.95,1.)*.91*exp(-abs(height)*390.);
  vec2 s=vec2(da,height);
  color+=smoothstep(0.,.7,-d.z)*(vec3(.997,.4,.174)*(.46*exp(-length(s)*11.)+1.85*exp(-length(s)*65.))
        +vec3(1.,.43,.34)*exp(-length(vec2(s.x*.19,s.y*3.9))*47.)+vec3(.72,.93,1.)*exp(-length(s)*231.));
  float curtain=height-.039-.012*sin(11.*d.x+.29*clock)-.024*noise(vec2(d.x*8.+clock*.07,9.));
  float ray=noise(vec2(d.x*180.-clock*.3,6.));
  color+=vec3(.04,.55,.78)*(.37+.63*ray)*exp(-abs(curtain)*41.)*smoothstep(-.19,.47,d.x)*.42;
  // Flecks of ice drift on a shell outside the fleet. Moving the eye
  // changes their parallax while the far stars stay at infinity.
  vec3 offset=eye+vec3(0.,0.,viewLens.y);
  float b=dot(offset,d);
  vec3 icePoint=(offset+d*(sqrt(max(0.,b*b+6400.-dot(offset,offset)))-b))*.93;
  icePoint+=clock*vec3(.045,.012,-.023);
  float seed=noise(floor(icePoint.xy)+floor(icePoint.z)*vec2(31.,17.)+.5);
  vec3 cell=fract(icePoint)-.5;
  float fleck=length(cell*vec3(1.,1.68,.73));
  color+=vec3(.51,.8,1.)*smoothstep(.973,1.,seed)*(.59*exp(-fleck*24.)+.12*exp(-fleck*9.));
  return color;
}

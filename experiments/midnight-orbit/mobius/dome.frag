precision highp float;
varying vec3 point, local, normal;
uniform float clock, light, drive;

void main(){
  vec3 eye=normalize(-point);
  vec3 n=normalize(normal);
  float view=dot(n,eye);
  float outside=smoothstep(-.22,.12,view);
  if(view<0.) n=-n;
  float grazing=1.-min(1.,abs(view));
  float rim=grazing*grazing;
  // The film follows the curved surface. Only a small refractive offset
  // in the reflected sky hints at the underlying geodesic facets.
  vec3 face=normalize(cross(dFdx(point),dFdy(point)));
  vec3 r=reflect(-eye,normalize(mix(n,face,.065)));
  vec2 p=vec2(local.z+.32*local.x,local.x-.46*local.y);
  float t=clock*.32;
  float swell=sin(1.65*p.x+.9*p.y+t)+.52*sin(2.8*p.y-.9*p.x-t);
  float flow=sin(3.1*p.y+.75*swell-t)+.32*cos(4.1*p.x-2.1*p.y+swell+t);
  float ripple=7.*length(vec2(.77*(p.x-2.5),p.y+.42))-.9*flow-clock*3.4;
  float wake=.5+.5*cos(ripple);
  float ridge=pow(wake,8.)*light;
  float depth=3.7*grazing+.49*swell+.24*flow+.22*light*sin(ripple);
  float hue=depth*2.4+.64*r.x;
  vec3 film=mix(vec3(.50,.23,1.),vec3(.04,.96,.68),.5+.5*cos(hue));
  film=mix(film,vec3(.12,.43,1.),.66*max(0.,sin(hue)));
  float ribbon=r.y+.29*r.x-.18*r.z+.16*swell+.08*flow+.07*light*sin(ripple);
  float sheen=exp(-8.*abs(ribbon-.45))+.56*exp(-13.*abs(ribbon+.67));
  float glint=exp(-52.*abs(ribbon-.45));
  float gleam=pow(.5+.5*cos(7.*depth+.5*r.y),5.);
  float strength=.014+.19*rim+.076*gleam*(.12+grazing)+.12*sheen;
  strength+=light*(.025+.065*sheen)+ridge*(.067+.07*drive)+drive*.046*gleam;
  vec3 color=mix(film,vec3(.88,.98,1.),min(1.,.49*glint+.26*rim+.24*ridge));
  gl_FragColor=vec4(color,(strength+.09*glint)*mix(.29,1.,outside));
}

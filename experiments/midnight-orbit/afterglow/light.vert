attribute vec3 position;
attribute vec2 uv;
attribute vec4 color;
uniform mat4 world,viewProjection;
uniform float power;
varying vec2 st;
varying float energy,kind,age,exhaust;
void main(){
  vec3 point=current(position);
  float travel=fract(color.w+time*.452);
  if(color.z==4.) point+=vec3(sign(point.x)*.16,.11+.112*sin(6.*travel+color.w),-2.19)*travel;
  if(color.z==2.||color.z==5.){
    float wave=8.*color.w-2.96*time;
    point.xy+=color.w*vec2(.112*cos(wave),.185*sin(wave+position.x));
  }
  vec4 p=world*vec4(point,1.);
  float scale=length(world[0].xyz);
  st=uv;energy=color.y;kind=color.z;age=color.w;
  exhaust=(kind==2.||kind==5.||(kind==1.&&position.z<0.))?1.:0.;
  if(kind>1.5&&kind<2.5)energy*=power*(.83+.17*sin(25.*age-5.*time));
  if(kind==4.)energy*=sin(3.14159*travel)*(.6+.4*cos(2.*time+age));
  if(kind>4.5)energy*=power*(1.-.94*smoothstep(.6,.96,abs(normalize(world[2].xyz).z)));
  if(kind==3.)energy*=.78+.45*sin(7.*position.z-4.*abs(position.x)+5.*time);
  if(kind==1.&&position.z>2.)energy*=1.-.68*smoothstep(.77,1.,abs(normalize(world[2].xyz).z));
  if(kind<.5)energy*=.77+.23*sin(2.*time+position.x*4.);
  p.xy+=uv*scale*color.x;
  p.z+=scale*(kind==1.?.048:.02);
  gl_Position=viewProjection*p;
}

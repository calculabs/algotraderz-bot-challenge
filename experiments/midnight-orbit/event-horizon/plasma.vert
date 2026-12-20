attribute vec3 position;
attribute vec2 uv;
attribute vec4 color;
uniform mat4 world,viewProjection;
uniform float charge,thrust;
varying vec2 st;
varying vec3 tint;
varying float energy,kind,age;
void main(){
  float s=sign(position.x);
  kind=color.z;
  st=uv;
  age=color.w;
  tint=sideColor(s);
  float radius=color.x;
  energy=color.y;
  vec3 p=position;
  vec3 cam=normalize(world[2].xyz);
  if(kind==1.||kind==2.){
    // Counter-rotating vortices peel away from the turbine mouths.
    float u=age;
    float t=1.-exp(-u*4.);
    float angle=position.y+s*(time*2.08-6.4*t-u*1.2);
    float width=(.258+.14*t+.052*sin(6.*u+time*2.+position.y))*position.z;
    float z=u*(5.2+charge*1.6);
    p=vec3(s*(1.168+.11*z)+cos(angle)*width,
       .153+.075*z+.79*sin(angle)*width,-2.18-z);
    p.xy+=u*vec2(.25*sin(8.*u-time*1.66+s),.39*sin(6.*u-time*1.93));
    p.xy+=u*vec2(.09*sin(21.*u+time+position.y),.124*sin(14.*u-time+position.y));
    radius*=.84+1.37*u;
    energy*=(1.-.88*smoothstep(.73,.997,abs(cam.z)))*(.93+.07*sin(21.*u-6.*time));
    energy*=thrust*pow(1.-u,1.85)*(1.+charge*.42);
    tint=mix(tint,vec3(.39,.12,1.),u*.58);
  }else if(kind==3.){
    float f=rupture(p);
    float phase=age*128.+time*2.7;
    p=crest(p);
    p+=f*vec3(.32*sin(phase)+.21*sign(p.x),.23+.24*cos(phase*1.24),-.52-.51*sin(phase*.24));
    energy*=.04+f*(.8+.2*sin(phase))*(1.-.68*f);
    tint=mix(tint,vec3(.78,.7,1.),.31);
  }else if(kind==4.){
    float f=fract(age+time*(.17+.045*color.y));
    p=flex(p);
    p+=vec3(.52*s*f,.32*f*sin(age*103.+f*8.),-2.75*f);
    energy=.86*sin(f*3.14159)*(.58+.42*cos(f*21.+age*25.));
  }else{
    p=flex(p);
    energy*=.84+.16*sin(time*3.+p.z*3.);
  }
  vec4 q=world*vec4(p,1.);
  q.xy+=uv*length(world[0].xyz)*radius;
  gl_Position=viewProjection*q;
}

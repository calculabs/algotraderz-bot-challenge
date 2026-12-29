precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 world,viewProjection;
uniform vec3 motion;
uniform vec2 emergence;
varying float seedBubble;
varying vec2 disc;
varying float opacity;
void main(){
  float j=position.x;
  float size;
  vec3 p;
  float reveal=emergence.y;
  seedBubble=step(1.5,position.z);
  if(seedBubble>0.){
    p=vec3(0.,.45,-.56);
    size=.36+emergence.x*.95+3.5*reveal;
    opacity=emergence.x*(1.-smoothstep(.24,.87,reveal));
  }else if(j>=1.){
    // Two soft pools of light around the shell and head.
    p=j==1.?vec3(0.,.6,-.65):vec3(0.,-.39,2.95);
    size=j==1.?3.95:2.38;
    opacity=-emergence.x*(.4+.6*reveal);
  }else{
    float a=fract(motion.x*(.34+.12*position.y)+j);
    p=vec3(sin(91.*j+2.*a)*(.55+1.2*a),-1.18+3.1*a*a+position.y-.5,-2.-6.*a);
    opacity=sin(a*3.14159)*.76;
    size=.035+.22*pow(fract(177.*j),3.);
    // Scatter the bubble film into tiny glints before resuming the tail trail.
    float trail=smoothstep(.55,1.,reveal);
    float spin=j*150.8+motion.x*.7;
    vec3 spray=vec3(cos(spin),sin(spin),position.y*2.-1.);
    p=mix(spray*(.8+reveal*4.5)+vec3(0.,.45,-.56),p,trail);
    opacity=mix(4.*reveal*(1.-reveal),opacity,trail)*emergence.x;
  }
  vec4 center=world*vec4(p,1.);
  float scale=length(world[0].xyz);
  // Keep the film and its glow in front of the shell while it forms.
  // Follow the camera axis so the disc stays centred at every orbit angle.
  if(j>=1.){
    vec3 viewDirection=normalize(vec3(viewProjection[0].z,viewProjection[1].z,viewProjection[2].z));
    float front=max(seedBubble,1.-smoothstep(.42,.94,reveal));
    center.xyz-=viewDirection*(2.5*scale*front);
  }
  center.xy+=uv*size*scale;
  gl_Position=viewProjection*center;
  disc=uv;
}

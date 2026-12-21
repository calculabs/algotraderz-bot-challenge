precision highp float;
attribute vec3 position, normal;
attribute vec2 uv;
uniform mat4 world,worldViewProjection;
uniform float time,keyAngle,keyZ,rotorAngle,hoverTime;
uniform vec2 motor;
uniform vec3 drip;
varying vec3 N,P,obj;
varying float paintId;
void main(){
 obj=position; paintId=uv.x;
 vec3 p=position,n=normal;
 if(uv.x==15.){
   // Travelling waves are anchored in the seam at either end.
   float t=clamp((p.y-.222)/.544,0.,1.);
   float phase=32.*p.y-2.1*time+13.*p.x;
   float wave=.007*sin(phase)+.004*sin(1.7*phase-28.*p.x+.63*time);
   p.z+=sin(3.14159*t)*wave;
 }else if(uv.x==22. || uv.x==29.){
   float a=keyAngle;
   mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
   p.xz=rot*(p.xz-vec2(0.,keyZ))+vec2(0.,keyZ);
   n.xz=rot*n.xz;
 }else if(uv.x==25.){
   vec2 axis=vec2(sign(p.x)*motor.x,motor.y);
   float a=sign(p.x)*rotorAngle;
   mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
   p.xy=rot*(p.xy-axis)+axis;
   n.xy=rot*n.xy;
   paintId=19.;
 }else if(uv.x==26. || uv.x==27.){
   if(hoverTime<=0.){
     gl_Position=vec4(2.,2.,2.,1.);
     return;
   }
   float cycle=mod(hoverTime,2.45);
   float grow=smoothstep(.0,1.56,cycle);
   float stretch=smoothstep(1.28,1.83,cycle);
   float fall=max(0.,cycle-1.83);
   float lengthY=.032+.061*grow+.066*stretch;
   p-=drip;
   if(uv.x==26.){
     float tip=clamp(-p.y/.148,0.,1.);
     float pinch=stretch*(1.-smoothstep(1.83,2.09,cycle));
     p.xz*=1.-.86*pinch*tip;
     p.y=mix(.022,-lengthY*(1.-.91*smoothstep(1.83,1.98,cycle)),(.022-p.y)/.17);
   }else{
     float size=(.16+.84*grow)*(1.-smoothstep(.25,.54,fall));
     float elongate=1.+.53*stretch*(1.-smoothstep(.0,.13,fall));
     p*=size;
     p.y*=elongate;
     n.y/=elongate;
     p.y-=lengthY+(.016+.047*stretch)*grow+fall*(.28+4.9*fall);
   }
   p*=smoothstep(0.,.2,hoverTime);
   p+=drip;
 }
 P=(world*vec4(p,1.)).xyz;
 N=normalize(mat3(world)*n);
 gl_Position=worldViewProjection*vec4(p,1.);
}

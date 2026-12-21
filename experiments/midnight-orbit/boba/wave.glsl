uniform vec4 tank;
float wave(vec3 p){
 vec3 q=p-tank.xyz;
 float k=tank.w,t=motion.z+.74*tank.x;
 vec2 h=q.xz/k;
 float swell=sin(h.y*2.94+1.97*t+sin(h.x*2.))+sin(h.x*4.21-h.y*1.74-t*1.49);
 swell+=.44*sin(7.1*h.y+2.4*h.x-2.8*t);
 return tank.y+k*((tank.x==0.?.19:.325)+(.063+.045*motion.w)*swell)-dot(motion.xy,q.xz);
}

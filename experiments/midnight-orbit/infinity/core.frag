precision highp float;
varying vec3 P,N,local;
uniform sampler2D grain;

float noise(vec2 p){return texture2D(grain,p/256.).x;}
float cell(vec2 p){
 vec2 f=fract(p),g=floor(p);
 float a=9.,b=9.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    vec2 k=vec2(float(i),float(j));
    vec2 q=k+.14+.72*texture2D(grain,(g+k+.5)/256.).xy-f;
    float d=dot(q,q);
    b=min(b,max(a,d));a=min(a,d);
 }
 return sqrt(b)-sqrt(a);
}
void main(){
 vec3 n=normalize(N), eye=normalize(-P);
 float fresnel=pow(1.-abs(dot(n,eye)),2.);
 vec3 r=reflect(-eye,n);
 vec3 c=abs(local)/.446;
 float border=1.-max(min(c.x,c.y),min(max(c.x,c.y),c.z));
 vec2 p=(local.xy+local.z*vec2(.75,-.93))*7.;
 float mist=.57*noise(p*1.9+r.xy*.7)+.27*noise(p*5.3)+.16*noise(p*17.);
 float crack=exp(-cell(p+.19*mist)*68.)+.42*exp(-cell(p*2.64+.08*mist)*73.);
 float line=exp(-max(0.,border)*27.);
 float spec=exp(-abs(r.y+.42*r.x-.31)*13.)+.54*exp(-abs(r.x+.54)*12.);
 vec3 ice=vec3(.22,.54,1.)*(.31+mist*.7+.5*fresnel)+vec3(.73,.91,1.)*(line+.76*crack+spec*.52);
 float a=.08+.43*pow(mist,3.)+.24*fresnel+.56*line+.68*crack+.16*spec;
 gl_FragColor=vec4(ice,min(.96,a));
}

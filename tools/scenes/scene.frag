#version 300 es
precision highp float; out vec4 o; uniform vec2 R; uniform int S; uniform vec2 J;
// all scenes share one horizon height so the interface can sit on it
#define BAY (S<2||S>3)
uniform bool MASK; // red = water, green = open sky
const float HZ=.40; // from bottom
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
const mat2 M=mat2(.8,-.6,.6,.8);
float fbm(vec2 p,int k){float a=.5,s=0.;for(int i=0;i<k;i++){s+=a*n2(p);p=M*p*2.03+17.1;a*=.5;}return s;}
vec3 sunD(){return normalize(S==0?vec3(.38,.055,1.):S==1?vec3(.40,.17,1.):S==2?vec3(.75,.30,1.):S==4?vec3(.62,.62,1.):S==5?vec3(-.62,.035,1.):vec3(-1.15,.42,.55));}
vec3 sky(vec3 d,bool cl){
 float y=max(d.y,0.);vec3 s=sunD();float m=max(dot(d,s),0.);vec3 c;
 if(S==0){c=mix(vec3(1.,.60,.42),vec3(.86,.50,.55),smoothstep(0.,.12,y));c=mix(c,vec3(.36,.42,.62),smoothstep(.06,.34,y));c=mix(c,vec3(.13,.23,.42),smoothstep(.28,.75,y));
  c+=vec3(1.,.55,.25)*pow(m,14.)*.55+vec3(1.,.7,.4)*pow(m,160.)*.7+vec3(1.,.86,.62)*smoothstep(.99965,.9998,m)*6.;}
 else if(S==1){c=mix(vec3(.42,.42,.60),vec3(.16,.27,.47),smoothstep(0.,.16,y));c=mix(c,vec3(.03,.075,.17),smoothstep(.1,.6,y));
  c+=vec3(.40,.50,.75)*pow(m,60.)*.22+vec3(.9,.93,1.)*smoothstep(.0125,.0112,length(d.xy/d.z-s.xy/s.z))*step(0.,d.z)*2.5+vec3(.6,.7,.9)*pow(m,900.)*.8;
  vec2 q=d.xy/d.z*170.;vec2 i=floor(q);float r=h1(i);vec2 f=fract(q)-.5-.3*(vec2(h1(i+3.),h1(i+9.))-.5);c+=step(.965,r)*smoothstep(.11,.0,length(f))*(r-.965)*30.*smoothstep(.05,.3,y);}
 else if(S==2){c=mix(vec3(.98,.84,.68),vec3(.50,.70,.80),smoothstep(0.,.25,y));c=mix(c,vec3(.19,.42,.58),smoothstep(.15,.7,y));c+=vec3(1.,.8,.5)*pow(m,8.)*.35+vec3(1.,.9,.7)*pow(m,120.)*.5;}
 else if(S==4){c=mix(vec3(.74,.87,.93),vec3(.36,.62,.82),smoothstep(0.,.22,y));c=mix(c,vec3(.10,.32,.62),smoothstep(.12,.7,y));c+=vec3(1.,.95,.8)*pow(m,10.)*.22;}
 else if(S==5){c=mix(vec3(1.,.47,.36),vec3(.80,.36,.50),smoothstep(0.,.10,y));c=mix(c,vec3(.36,.26,.54),smoothstep(.05,.30,y));c=mix(c,vec3(.10,.11,.30),smoothstep(.22,.7,y));c+=vec3(1.,.45,.25)*pow(m,10.)*.55+vec3(1.,.6,.35)*pow(m,120.)*.5;}
 else{c=mix(vec3(.98,.74,.60),vec3(.62,.62,.74),smoothstep(0.,.2,y));c=mix(c,vec3(.20,.34,.56),smoothstep(.12,.65,y));c+=vec3(1.,.6,.35)*pow(m,6.)*.35;}
 if(cl&&d.y>.004){
  vec2 p=d.xz/(d.y+.09);float f=smoothstep(.0,.10,d.y);
  float a=fbm(p*vec2(.42,.95)+vec2(3.1,float(S)*7.3),8);a+=.35*(fbm(p*vec2(1.7,3.4)+9.,6)-.5);
  float lo=S==2?.50:S==4?.53:.47;float cv=smoothstep(lo,lo+.30,a)*f*(S==1?.55:S==3?.6:.85);
  float b=fbm((p+s.xz*.25)*vec2(.42,.95)+vec2(3.1,float(S)*7.3),6);float li=clamp((a-b)*2.6+.5,0.,1.);
  vec3 dk=S==0?vec3(.40,.31,.44):S==1?vec3(.10,.14,.25):S==2?vec3(.62,.70,.76):S==4?vec3(.66,.75,.83):S==5?vec3(.27,.20,.38):vec3(.50,.44,.55);
  vec3 lt=S==0?vec3(1.15,.62,.46):S==1?vec3(.36,.42,.58):S==2?vec3(1.05,.99,.90):S==4?vec3(1.06,1.05,1.02):S==5?vec3(1.12,.50,.44):vec3(1.1,.76,.62);
  vec3 cc=mix(dk,lt,li);cc+=lt*pow(m,24.)*.5*(1.-cv*.6);c=mix(c,cc,cv);
 }
 return c;}
// land
float land(vec2 p,int k){
 if(BAY){ // headlands either side of a bay
  float r=fbm(p*.22+vec2(5.,1.7),k);float side=smoothstep(3.,15.,abs(p.x+1.2-.10*p.y)-.12*p.y*0.);
  float far=smoothstep(26.,34.,p.y)*(1.-smoothstep(44.,56.,p.y));
  float nearR=smoothstep(4.5,8.5,p.x-.1*p.y)*smoothstep(13.,17.,p.y)*(1.-smoothstep(22.,27.,p.y));
  float l=far*side*(r*5.2-.9)+nearR*(r*4.6-.7);return l-.18;}
 if(S==2){float r=0.,a=.5;vec2 q=p*.16+vec2(2.3,8.1);for(int i=0;i<k;i++){float n=1.-abs(2.*n2(q)-1.);r+=a*n*n;q=M*q*2.1+3.7;a*=.47;}
  float valley=smoothstep(.5,14.,abs(p.x-1.5*sin(p.y*.12)));return r*9.5*mix(.22,1.,valley)*smoothstep(2.,20.,p.y)-3.6;}
 vec2 q=p*vec2(.13,.20)+vec2(1.,3.);q+=.5*vec2(n2(q*1.3),n2(q*1.1+7.));float a=n2(q),b=n2(q*2.1+5.);
 float d=(1.-abs(2.*a-1.));d=pow(d,1.25)*2.3;float e=(1.-abs(2.*b-1.))*.42;return d+e+.02*fbm(p*3.,3)-2.15;}
vec3 ln(vec2 p,float e,int k){float a=land(p,k);return normalize(vec3(a-land(p+vec2(e,0),k),e,a-land(p+vec2(0,e),k)));}
vec3 fog(vec3 c,vec3 d,float t){vec3 f=sky(normalize(vec3(d.x,.015,d.z)),false);float k=S==2?.017:S==3?.016:S==0?.017:.013;return mix(c,f,1.-exp(-t*k));}
vec3 water(vec3 ro,vec3 d){
 float t=-ro.y/min(d.y,-1e-4);vec2 p=ro.xz+d.xz*t;vec3 s=sunD();
 float e=.002+t*.0012;float amp=.62/(1.+t*.11);
 #define W(q) (fbm((q)*vec2(.9,2.2),6)*.16+fbm((q)*vec2(3.6,8.)+4.,5)*.045+fbm((q)*vec2(14.,26.),3)*.010)
 float a=W(p);vec3 n=normalize(vec3((a-W(p+vec2(e,0)))/e*amp,1.,(a-W(p+vec2(0,e)))/e*amp*.9));
 vec3 r=reflect(d,n);r.y=abs(r.y)+.01;r=normalize(r);float F=.03+.97*pow(1.-max(dot(-d,n),0.),5.);
 vec3 deep=S==0?vec3(.045,.12,.17):S==4?vec3(.02,.22,.32):S==5?vec3(.03,.05,.13):vec3(.008,.03,.06);vec3 c=mix(deep,sky(r,false),clamp(F*1.05+.06,0.,1.));
 float sp=pow(max(dot(r,s),0.),S==0?220.:260.);c+=(S==0?vec3(1.6,.95,.55)*2.:S==4?vec3(1.,.98,.9)*1.5:S==5?vec3(1.6,.7,.45)*1.6:vec3(.7,.8,1.)*1.6)*sp;
 return fog(c,d,min(t,60.)*.55);}
vec3 render(vec2 fc){
 vec2 u=(fc-vec2(.5,HZ)*R)/R.y;vec3 ro=vec3(0.,BAY?1.0:S==2?1.6:1.55,0.);vec3 d=normalize(vec3(u.x,u.y,S==2?1.35:1.45));
 vec3 s=sunD();float t=.05,tm=70.;bool hit=false;float pt=t;
 for(int i=0;i<900;i++){vec3 p=ro+d*t;float h=p.y-land(p.xz,BAY?7:7);if(h<.0008*t){hit=true;break;}pt=t;t+=max(h*.28,.0025*t);if(t>tm||(d.y>0.&&p.y>9.))break;}
 if(hit){for(int i=0;i<7;i++){float m=.5*(pt+t);vec3 p=ro+d*m;if(p.y<land(p.xz,7))t=m;else pt=m;}}
 bool wat=BAY&&d.y<0.&&(!hit||(ro+d*t).y<0.);
 if(MASK)return wat?vec3(1,0,0):hit?vec3(0):vec3(0,1,0);
 if(wat)return water(ro,d);
 if(!hit){vec3 c=sky(d,true);return S>=2&&d.y<0.?fog(vec3(.4),d,9999.):c;}
 vec3 p=ro+d*t;vec3 n=ln(p.xz,.0015*t+.002,S==3?6:11);
 float sh=1.;float q=.06;for(int i=0;i<90;i++){vec3 z=p+s*q;float h=z.y-land(z.xz,6);sh=min(sh,9.*h/q);if(sh<0.||q>14.)break;q+=max(h*.5,.05);}sh=clamp(sh,0.,1.);
 float df=max(dot(n,s),0.)*sh;vec3 amb=sky(normalize(vec3(n.x*.3,.6,n.z*.3)),false);vec3 al,sc;
 if(S==0){al=mix(vec3(.16,.17,.12),vec3(.33,.25,.20),smoothstep(.75,.5,n.y));sc=vec3(1.7,.85,.45);}
 else if(S==1){al=vec3(.05,.06,.07);sc=vec3(.5,.6,.8);}
 else if(S==4){al=mix(vec3(.13,.20,.09),vec3(.40,.35,.28),smoothstep(.80,.55,n.y));sc=vec3(1.7,1.6,1.4);}
 else if(S==5){al=mix(vec3(.13,.12,.12),vec3(.28,.20,.19),smoothstep(.75,.5,n.y));sc=vec3(1.5,.6,.4);}
 else if(S==2){float f=fbm(p.xz*3.,5);al=mix(vec3(.10,.17,.09)*(.6+f),vec3(.34,.31,.28)*(.6+.8*f),smoothstep(.80,.62,n.y+.1*f));al=mix(al,vec3(.9,.93,.97),smoothstep(1.1,2.1,p.y+f*.8)*smoothstep(.45,.7,n.y));sc=vec3(2.1,1.65,1.1);}
 else{float rp=sin((p.x*.8+p.z*2.6+1.6*n2(p.xz*1.7))*16.)*.5+.5;al=vec3(.70,.42,.27)*(.93+.10*rp*smoothstep(14.,2.,t));sc=vec3(2.1,1.25,.75);}
 vec3 c=al*(sc*df+amb*(S==3?.95:.65));
 if(S==1||S==5){vec2 g=p.xz*5.;vec2 i=floor(g);float r=h1(i);float w=step(.70,r)*smoothstep(1.3,.05,p.y)*smoothstep(.30,.05,length(fract(g)-.5));c+=vec3(2.6,1.45,.6)*w*(.4+r);}
 c=fog(c,d,t);
 if(S==2){float m=exp(-max(p.y+1.6,0.)*1.1)*(1.-exp(-t*.05));m*=.55+.9*fbm(p.xz*.35,4);c=mix(c,vec3(.70,.80,.86),clamp(m,0.,.75));}
 return c;}
void main(){vec2 f=gl_FragCoord.xy+J;vec3 c=render(f);if(MASK){o=vec4(c,1);return;}
 c*=S==0?.66:S==1?.62:S==2?.66:.66;c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,S==1?1.05:S==2?1.4:S==4?1.3:1.22);c=max(c,0.);
 c=c*(2.51*c*.62+.03)/(c*.62*(2.43*c*.62+.59)+.14)*.62*1.12;c=pow(clamp(c,0.,1.),vec3(1./2.2)*1.35);
 o=vec4(c,1);}

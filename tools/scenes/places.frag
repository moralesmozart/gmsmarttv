// Still lifes for the hotel's places, set on a terrace over the same bay. places.cjs puts scene.frag in front of this file.
uniform int O; // 0 breakfast, 1 dinner, 2 bar, 3 pool, 4 spa, 5 harbour, 6 market, 7 lighthouse, 8 room service
const float TY=.84; // height of the table
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float cyl(vec3 p,float r,float h,float e){vec2 d=vec2(length(p.xz)-r,abs(p.y)-h)+e;return min(max(d.x,d.y),0.)+length(max(d,0.))-e;}
float box(vec3 p,vec3 b,float e){vec3 d=abs(p)-b+e;return min(max(d.x,max(d.y,d.z)),0.)+length(max(d,0.))-e;}
float ell(vec3 p,vec3 r){float k=length(p/r);return k*(k-1.)/length(p/(r*r));}
float seg(vec2 p,vec2 a,vec2 b){vec2 u=p-a,v=b-a;return length(u-v*clamp(dot(u,v)/dot(v,v),0.,1.));}
float tor(vec3 p,float a,float b){return length(vec2(length(p.xz)-a,p.y))-b;}
vec2 mn(vec2 a,vec2 b){return a.x<b.x?a:b;}
vec2 hash2(float n){return fract(sin(vec2(n,n+1.7))*vec2(43758.5,22578.1));}
// a bowl shape turned on a wheel: profile goes from the stem to the rim
float cup(vec3 p,float r0,float r1,float h,float t){float y=clamp(p.y/h,0.,1.),r=mix(r0,r1,pow(y,.42));float d=abs(length(p.xz)-r)*.8-t;d=max(d,p.y-h);d=max(d,-p.y);return min(d,cyl(p-vec3(0,.012,0),r0,.012,.008));}
// materials: 1 stone, 2 porcelain, 3 orange, 4 coffee, 5 wax, 6 flame, 7 dark stone, 8 cloth, 9 wood, 10 metal, 11 leaf, 12 sail, 13 hull, 14 white wall, 15 lamp, 16 lemon, 17 pool edge, 18 bread, 19 red band, 20 plate food
vec2 map(vec3 p){
 vec2 r=vec2(1e3,0.);
 if(O<=2||O==4||O==6||O==8){ // the terrace table
  r=vec2(box(p-vec3(.2,TY-.06,1.35),vec3(3.4,.06,1.02),.02),O==6?9.:1.);
 }
 if(O==0){
  vec3 q=p-vec3(.64,TY,1.62);r=mn(r,vec2(max(cyl(q-vec3(0,.012,0),.245,.012,.01),-ell(q-vec3(0,.05,0),vec3(.2,.035,.2))),2.));
  r=mn(r,vec2(max(cup(q-vec3(0,.022,0),.075,.148,.17,.006),-1.),2.));r=mn(r,vec2(cyl(q-vec3(0,.158,0),.135,.004,.002),4.));
  vec3 h=q-vec3(-.165,.115,0);r=mn(r,vec2(length(vec2(length(h.xy)-.048,h.z))-.011,2.));
  vec3 b=p-vec3(1.00,TY,1.95);float w=max(abs(length(b-vec3(0,.21,0))-.235)-.008,b.y-.155);r=mn(r,vec2(max(w,-b.y+.0),2.));r=mn(r,vec2(cyl(b-vec3(0,.012,0),.11,.012,.006),2.));
  for(int i=0;i<5;i++){float a=float(i)*1.31+.4;vec3 c=i==4?vec3(.02,.285,.0):vec3(cos(a)*.115,.17+.02*sin(a*3.),sin(a)*.115);r=mn(r,vec2(length(b-c)-.098+.0012*n2(b.xy*160.),3.));}
  vec3 l=b-vec3(.02,.385,0);l.xy=mat2(.8,.6,-.6,.8)*l.xy;r=mn(r,vec2(ell(l-vec3(.05,0,0),vec3(.075,.007,.032)),11.));
  vec3 c=p-vec3(.24,TY,1.56);r=mn(r,vec2(cyl(c-vec3(0,.010,0),.19,.010,.008),2.));
  float an=atan(c.x,.075-c.z),rr=length(vec2(c.x,c.z-.075));float th=.056*sqrt(max(0.,1.-pow(abs(an)/1.75,2.)));vec3 cr=vec3((rr-.105)*.9,(c.y-.020-th*.8),0.);r=mn(r,vec2((length(cr.xy)-th*(1.+.10*abs(sin(an*5.2+.6))))*.55,18.));
 }
 if(O==1||O==2||O==8){ // candle
  vec3 q=p-vec3(O==1?.74:O==2?.38:.36,TY,O==2?1.78:O==1?2.14:1.86);float hh=O==1?.30:.12;r=mn(r,vec2(cyl(q-vec3(0,hh*.5,0),O==1?.030:.055,hh*.5,.008),5.));if(O==1)r=mn(r,vec2(cyl(q-vec3(0,.012,0),.085,.012,.008),10.));
  vec3 f=q-vec3(0,hh+.052,0);r=mn(r,vec2(ell(f,vec3(.0125,.036,.0125)),6.));
 }
 if(O==1){
  vec3 q=p-vec3(.60,TY,1.58);r=mn(r,vec2(max(cyl(q-vec3(0,.016,0),.30,.016,.012),-ell(q-vec3(0,.055,0),vec3(.235,.036,.235))),2.));
  vec3 f=q-vec3(-.01,.052,0);f.xz=mat2(.86,.5,-.5,.86)*f.xz;r=mn(r,vec2(smin(ell(f,vec3(.15,.034,.052)),ell(f-vec3(.03,.012,0),vec3(.10,.034,.040)),.02),20.));
  vec3 s=q-vec3(.10,.050,-.10);r=mn(r,vec2(max(length(s-vec3(0,.0,0))-.045,-s.y),16.));
  for(int i=0;i<4;i++){float a=float(i)*.8+2.4;vec3 g=q-vec3(cos(a)*.13,.058,sin(a)*.12);g.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*g.xz;r=mn(r,vec2(ell(g,vec3(.055,.006,.018)),11.));}
 }
 if(O==8){
  vec3 q=p-vec3(.86,TY,1.92);r=mn(r,vec2(cyl(q-vec3(0,.014,0),.40,.014,.012),10.));
  float d=max(length(q-vec3(0,.03,0))-.31,-(q.y-.03));r=mn(r,vec2(d,10.));r=mn(r,vec2(cyl(q-vec3(0,.045,0),.322,.013,.012),10.));r=mn(r,vec2(length(q-vec3(0,.385,0))-.036,10.));r=mn(r,vec2(cyl(q-vec3(0,.345,0),.013,.02,.004),10.));
 }
 if(O==4){
  vec3 q=p-vec3(.66,TY,1.62);float d=ell(q-vec3(0,.075,0),vec3(.215,.078,.165));r=mn(r,vec2(d,7.));r=mn(r,vec2(ell(q-vec3(.018,.205,0),vec3(.165,.060,.13)),7.));r=mn(r,vec2(ell(q-vec3(-.012,.305,0),vec3(.122,.046,.10)),7.));r=mn(r,vec2(ell(q-vec3(.006,.380,0),vec3(.080,.034,.07)),7.));
  for(int i=0;i<3;i++){vec3 t=p-vec3(1.08,TY+(i==2?.265:.098),1.62+(i==0?0.:i==1?.21:.105));float c=length(t.yz)-.098;float sp=atan(t.y,t.z);float ro_=length(t.yz);float g=.006*sin(ro_*150.+sp);c=max(c,abs(t.x)-.20-.012*sin(ro_*110.+sp));r=mn(r,vec2(c*.7,8.));}
  vec3 c=p-vec3(.33,TY,1.62);r=mn(r,vec2(cyl(c-vec3(0,.055,0),.062,.055,.010),5.));r=mn(r,vec2(ell(c-vec3(0,.158,0),vec3(.0125,.036,.0125)),6.));
  c=p-vec3(.13,TY,1.88);r=mn(r,vec2(cyl(c-vec3(0,.09,0),.055,.09,.010),5.));r=mn(r,vec2(ell(c-vec3(0,.226,0),vec3(.0125,.036,.0125)),6.));
 }
 if(O==6){
  for(int k=0;k<3;k++){vec3 q=p-vec3(-.02+float(k)*.60,TY,1.66+.03*float(k));q.yz=mat2(.985,-.17,.17,.985)*q.yz;vec3 a=q-vec3(0,.075,0);
   float b=box(a,vec3(.27,.075,.24),.006);b+=.0035*smoothstep(.06,.0,abs(abs(a.y)-.026)/.05);b=max(b,-box(a-vec3(0,.03,0),vec3(.252,.075,.222),.004));r=mn(r,vec2(b*.8,9.));
   if(length(a)>.5)r=mn(r,vec2(length(a)-.42,0.));else{for(int i=0;i<4;i++)for(int j=0;j<4;j++){vec2 h=hash2(float(i*7+j*13+k*31));float rd=k==1?.066:.078;vec3 c=vec3(-.19+float(i)*.127+(h.x-.5)*.02+.02*mod(float(j),2.),.068+h.y*.045+.055*sin(float(i)*1.05)+.022*float(j),-.148+float(j)*.110);vec3 z=a-c;float dd=k==1?ell(mat3(.8,.6,0,-.6,.8,0,0,0,1)*z,vec3(.082,.062,.062)):length(z)-rd;r=mn(r,vec2(dd,k==0?3.:k==1?16.:21.));}}}
 }
 if(O==3){ // infinity pool, two chairs and a parasol
  float deck=box(p-vec3(3.6,.38,4.),vec3(2.35,.10,6.),.02);r=vec2(deck,1.);
  r=mn(r,vec2(box(p-vec3(-1.6,.395,4.55),vec3(2.9,.028,.07),.012),17.));
  vec3 q=p-vec3(1.72,.48,3.7);r=mn(r,vec2(cyl(q-vec3(0,.62,0),.018,.66,.004),9.));float a=atan(q.z,q.x);vec3 u=q-vec3(0,1.38,0);float rr=length(u.xz);float cone=max(abs(u.y+rr*.36+.010*cos(a*8.)*rr)-.012,rr-.86-.02*cos(a*8.));r=mn(r,vec2(cone*.7,12.));r=mn(r,vec2(length(u-vec3(0,.05,0))-.03,9.));
  for(int i=0;i<2;i++){vec3 c=p-vec3(1.72+float(i)*.78,.48,2.75+float(i)*.25);c.xz=mat2(.96,-.28,.28,.96)*c.xz;float s=box(c-vec3(0,.17,.1),vec3(.24,.028,.52),.02);vec3 bk=c-vec3(0,.32,-.56);bk.yz=mat2(.80,-.60,.60,.80)*bk.yz;s=min(s,box(bk,vec3(.24,.026,.26),.02));r=mn(r,vec2(s,8.));r=mn(r,vec2(min(box(c-vec3(.2,.07,.45),vec3(.018,.08,.018),.004),min(box(c-vec3(-.2,.07,.45),vec3(.018,.08,.018),.004),min(box(c-vec3(.2,.07,-.3),vec3(.018,.08,.018),.004),box(c-vec3(-.2,.07,-.3),vec3(.018,.08,.018),.004)))),9.));}
 }
 if(O==5){ // sailing boats
  for(int i=0;i<4;i++){vec3 c=i==0?vec3(2.35,0.,6.2):i==1?vec3(5.6,0.,17.):i==2?vec3(1.2,0.,15.):vec3(10.5,0.,20.);vec3 q=p-c;float an=i==0?.35:i==1?-.5:i==2?.8:-.2;q.xz=mat2(cos(an),-sin(an),sin(an),cos(an))*q.xz;q.xy=mat2(.998,.06,-.06,.998)*q.xy;
   if(length(q-vec3(0,1.2,0))>2.4)r=mn(r,vec2(length(q-vec3(0,1.2,0))-2.0,0.));else{float y=clamp((q.y+.05)/.36,0.,1.);float wd=.30*sqrt(max(0.,1.-pow(abs(q.x)/1.12,2.4)))*mix(.55,1.,y);float hull=max(max(abs(q.z)-wd,abs(q.x)-1.12),max(q.y-.27-.05*q.x*q.x,-q.y-.10));r=mn(r,vec2(hull*.6,13.));r=mn(r,vec2(box(q-vec3(-.15,.32,0),vec3(.34,.07,.14),.04),14.));
    r=mn(r,vec2(cyl(q-vec3(.12,1.42,0),.016,1.25,.004),9.));
    float bow=.10*sin(clamp((q.y-.5)/2.1,0.,1.)*3.14);vec3 z=q-vec3(0,0,bow);float ms=max(max(z.x-.09,.45-z.y),(-z.x*2.12+z.y-2.68*1.)*.43);ms=max(ms,-(z.x+1.02));ms=max(ms,abs(z.z)-.008);r=mn(r,vec2(ms*.7,12.));
    float js=max(max(.16-z.x,.42-z.y),(z.x*2.35+z.y-2.62)*.39);js=max(js,abs(z.z+.05)-.008);r=mn(r,vec2(js*.7,12.));}}
 }
 if(O==7){ // the lighthouse on its rock
  vec3 q=p-vec3(4.1,.0,10.0);float rk=ell(q-vec3(.6,-.35,.4),vec3(3.2,1.0,1.7));rk+=.30*(fbm(p.xz*1.3+p.y,5)-.5)+.10*(fbm(p.xy*4.,4)-.5);r=vec2(rk*.55,7.);
  vec3 t=q-vec3(0,.55,0);float rad=mix(.34,.20,clamp(t.y/2.3,0.,1.));float d=max(length(t.xz)-rad,abs(t.y-1.10)-1.25)*.9;float bd=step(.5,fract(t.y*.72+.12));r=mn(r,vec2(d,bd>.5?19.:14.));
  r=mn(r,vec2(cyl(t-vec3(0,2.38,0),.29,.035,.01),14.));r=mn(r,vec2(cyl(t-vec3(0,2.60,0),.135,.19,.01),15.));float cp=max(length(t.xz)-.22+max(t.y-2.80,0.)*.95,max(2.78-t.y,t.y-3.05));r=mn(r,vec2(cp*.7,19.));
  r=mn(r,vec2(box(q-vec3(.95,.82,.25),vec3(.42,.22,.26),.01),14.));vec3 rf=q-vec3(.95,1.04,.25);r=mn(r,vec2(max(box(rf,vec3(.47,.22,.30),.0),(abs(rf.z)*.75+rf.y-.21)*.8),19.));
 }
 return r;}
// glasses are drawn over the picture, bending what is behind them
float glassMap(vec3 p,out float liq){liq=1e3;
 if(O==1){vec3 q=p-vec3(.96,TY,2.02);float st=cyl(q-vec3(0,.008,0),.085,.008,.005);st=min(st,cyl(q-vec3(0,.13,0),.0075,.125,.003));vec3 b=q-vec3(0,.385,0);float s=ell(b,vec3(.112,.145,.112));float sh=max(abs(s)-.0035,b.y-.10);liq=max(s+.006,b.y+.012);return min(st,sh);}
 if(O==2){vec3 q=p-vec3(.80,TY,1.62);float st=cyl(q-vec3(0,.008,0),.105,.008,.005);st=min(st,cyl(q-vec3(0,.135,0),.0085,.13,.003));vec3 b=q-vec3(0,.365,0);float s=ell(b,vec3(.155,.105,.155));float sh=max(abs(s)-.004,b.y);liq=max(s+.007,b.y+.022);
  vec3 g=p-vec3(1.07,TY,1.90);float g1=max(abs(length(g.xz)-.092)-.004,abs(g.y-.125)-.125);g1=min(g1,cyl(g-vec3(0,.012,0),.092,.012,.004));liq=min(liq,cyl(g-vec3(0,.098,0),.086,.072,.004));return min(min(st,sh),g1);}
 if(O==0){vec3 g=p-vec3(.93,TY,1.60);float g1=max(abs(length(g.xz)-.070-.02*g.y)-.0035,abs(g.y-.14)-.14);g1=min(g1,cyl(g-vec3(0,.012,0),.070,.012,.004));liq=max(length(g.xz)-.066-.02*g.y,abs(g.y-.122)-.10);return g1;}
 return 1e3;}
vec3 nrm(vec3 p){vec2 e=vec2(.0008*(1.+length(p)*.3),0);return normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x,map(p+e.yxy).x-map(p-e.yxy).x,map(p+e.yyx).x-map(p-e.yyx).x));}
float march(vec3 ro,vec3 d,float mx,out float id){float t=.05;for(int i=0;i<260;i++){vec2 h=map(ro+d*t);if(h.x<.0004*t){id=h.y;return t;}t+=h.x*.85;if(t>mx)break;}id=0.;return -1.;}
float shade(vec3 p,vec3 s,float k){float r=1.,t=.02;for(int i=0;i<60;i++){float h=map(p+s*t).x;r=min(r,k*h/t);t+=clamp(h,.01,.25);if(r<.002||t>5.)break;}return clamp(r,0.,1.);}
float ao(vec3 p,vec3 n){float a=0.,w=1.;for(int i=1;i<6;i++){float h=.035*float(i);a+=(h-map(p+n*h).x)*w;w*=.72;}return clamp(1.-3.2*a,0.,1.);}
vec3 flamePos(){return O==1?vec3(.74,TY+.352,2.14):O==2?vec3(.38,TY+.172,1.78):O==8?vec3(.36,TY+.172,1.86):O==4?vec3(.33,TY+.158,1.62):O==7?vec3(4.1,3.15,10.0):vec3(0);}
bool lit(){return O==1||O==2||O==4||O==8;}
vec3 env(vec3 d){d.y=abs(d.y)*.9+.02;return sky(normalize(d),false);}
vec3 surf(vec3 p,vec3 d,float id,float t){
 vec3 n=nrm(p),s=sunD(),key=normalize(O==7||O==5?vec3(-.7,.45,-.35):vec3(-.75,.62,-.42));
 vec3 al=vec3(.5);float gl=.04,rg=.35,tr=0.;
 if(id==1.){float f=fbm(p.xz*vec2(3.,5.),6),v=smoothstep(.012,.0,abs(fbm(p.xz*2.1+4.,5)-.5));al=mix(vec3(.50,.47,.45),vec3(.62,.58,.54),f)-.10*v;gl=.05;rg=.10;if(O==2||O==1||O==8){al*=vec3(.42,.38,.42);}if(O==4)al*=vec3(.62,.55,.52);n=normalize(n+.02*vec3(n2(p.xz*60.)-.5,0,n2(p.zx*60.)-.5));}
 if(id==2.){al=vec3(.86,.84,.80);gl=.045;rg=.6;}
 if(id==3.){al=vec3(.98,.36,.04);n=normalize(n+.16*vec3(n2(p.xy*120.)-.5,n2(p.yz*120.)-.5,n2(p.zx*120.)-.5));tr=.25;rg=.18;}
 if(id==4.){al=vec3(.09,.035,.015);rg=.8;gl=.05;}
 if(id==5.){al=vec3(.93,.86,.74);tr=.6;}
 if(id==6.)return vec3(9.,5.2,2.1);
 if(id==7.){float f=fbm(p.xy*9.+p.z*5.,5);al=O==7?mix(vec3(.11,.10,.09),vec3(.30,.26,.22),f)*(.6+.8*smoothstep(.2,.8,n.y)):mix(vec3(.055,.055,.065),vec3(.13,.125,.13),f);rg=.30;n=normalize(n+.05*(f-.5));}
 if(id==8.){al=vec3(1.05,1.01,.95);n=normalize(n+.05*vec3(n2(p.xy*230.)-.5,n2(p.yz*230.)-.5,n2(p.zx*230.)-.5));rg=0.;}
 if(id==9.){float g=fbm(vec2(p.x*3.,p.y*60.+p.z*46.)+n2(p.xz*3.)*2.,4);al=mix(vec3(.24,.125,.06),vec3(.50,.30,.16),g);rg=.10;}
 if(id==10.){al=vec3(.0);gl=.86;rg=1.;}
 if(id==11.){al=vec3(.10,.26,.06);tr=.3;}
 if(id==12.){al=vec3(.95,.92,.86);tr=.55;rg=0.;if(O==3){float a=atan(p.z-3.7,p.x-1.72);al=mix(vec3(.96,.90,.80),vec3(.86,.36,.22),step(.0,cos(a*8.)));}}
 if(id==13.){al=p.y<.09?vec3(.45,.10,.07):vec3(.90,.90,.88);rg=.3;}
 if(id==14.){al=vec3(.90,.87,.82);rg=.05;}
 if(id==15.)return vec3(6.5,4.6,2.2);
 if(id==16.){al=vec3(.98,.74,.06);tr=.22;n=normalize(n+.12*vec3(n2(p.xy*140.)-.5,n2(p.yz*140.)-.5,n2(p.zx*140.)-.5));rg=.2;}
 if(id==17.){al=vec3(.62,.60,.56);rg=.3;}
 if(id==18.){float f=fbm(p.xz*24.,5);al=mix(vec3(.62,.29,.08),vec3(.86,.54,.22),f);rg=.22;}
 if(id==19.){al=vec3(.72,.13,.08);rg=.1;}
 if(id==20.){float f=smoothstep(.45,.6,fbm(p.xz*vec2(30.,60.),4));al=mix(vec3(.74,.42,.20),vec3(.30,.13,.05),f);rg=.4;}
 if(id==21.){al=vec3(.36,.52,.07);tr=.2;rg=.2;n=normalize(n+.10*vec3(n2(p.xy*140.)-.5,n2(p.yz*140.)-.5,0.));}
 vec3 sc=S==0?vec3(2.6,1.35,.75):S==1?vec3(.50,.62,.95):S==4?vec3(3.0,2.8,2.4):vec3(2.2,.85,.55);
 vec3 kc=S==0?vec3(1.9,1.42,1.15):S==1?vec3(.34,.36,.48):S==4?vec3(1.3,1.28,1.25):vec3(1.05,.72,.74);
 float a=ao(p,n);vec3 q=p+n*.003;float sh=shade(q,s,14.),ks=shade(q,key,5.);
 vec3 am=sky(normalize(vec3(n.x*.5,max(n.y,0.)*.7+.25,-abs(n.z)*.2+.3)),false);am=mix(am,vec3(dot(am,vec3(.33))),.35);
 vec3 c=al*(sc*max(dot(n,s),0.)*sh+kc*max(dot(n,key),0.)*mix(.25,1.,ks)+am*(.55+.45*n.y)*a*.95);
 c+=al*sc*tr*pow(max(dot(-n,s)*.5+.5,0.),2.)*.55;
 if(lit()){for(int i=0;i<2;i++){if(i==1&&O!=4)break;vec3 fp=i==1?vec3(.13,TY+.226,1.88):flamePos();vec3 l=fp-p;float r=length(l);l/=r;float fs=id==5.?1.:mix(.35,1.,shade(q+n*.004,l,7.));c+=al*vec3(1.,.52,.20)*.17/(r*r+.03)*max(dot(n,l)*.8+.2,0.)*fs;if(id==5.)c+=vec3(1.,.50,.18)*exp(-max(fp.y-.05-p.y,0.)*13.)*1.1*exp(-6.*length(p.xz-fp.xz)*0.);}}
 vec3 r=reflect(d,n);float F=gl+(1.-gl)*pow(1.-max(dot(-d,n),0.),5.);
 if(rg>0.){vec3 e=env(r);if(id==10.||id==1.||id==4.||id==2.){float id2;float t2=march(q,r,3.,id2);if(t2>0.&&id2>0.){vec3 p2=q+r*t2;e=id2==6.?vec3(7.,4.,1.6):id2==1.?vec3(.22,.20,.21)*(am*1.4+kc*.4):id2==5.?vec3(1.1,.72,.40):id2==3.?vec3(.7,.24,.03):vec3(.5)*(am+kc*.5);}}
  c=mix(c,e*(id==10.?vec3(.93,.86,.78):vec3(1.)),clamp(F*(rg>=.6?1.:rg*2.2),0.,1.));
  c+=(sc*pow(max(dot(r,s),0.),120.)*sh*3.+kc*pow(max(dot(r,key),0.),rg>.5?300.:40.)*(rg>.5?3.5:.45)*ks)*rg;
  if(lit()){vec3 l=normalize(flamePos()-p);c+=vec3(1.,.55,.22)*pow(max(dot(r,l),0.),rg>.5?260.:30.)*rg*1.6;}}
 return c;}
vec3 poolWater(vec3 ro,vec3 d,float t){vec3 p=ro+d*t;vec2 q=p.xz;float a=fbm(q*vec2(2.2,3.6),5),e=.006;vec3 n=normalize(vec3((a-fbm((q+vec2(e,0))*vec2(2.2,3.6),5))/e*.055,1.,(a-fbm((q+vec2(0,e))*vec2(2.2,3.6),5))/e*.055));
 vec3 r=reflect(d,n);r.y=abs(r.y)+.01;float F=.02+.98*pow(1.-max(dot(-d,n),0.),5.);vec3 rd=refract(d,n,.75);vec3 b=p+rd*(.9/max(-rd.y,.1));vec2 g=abs(fract(b.xz*3.2)-.5);float tile=smoothstep(.47,.5,max(g.x,g.y));
 vec2 cq=b.xz*3.;float ca=0.;for(int i=0;i<3;i++){cq+=vec2(sin(cq.y*1.7+float(i)),cos(cq.x*1.5));ca+=pow(1.-abs(sin(cq.x+cq.y*.7)),7.);}vec3 c=vec3(.05,.50,.58)*(1.-.12*tile)*(.75+.35*ca);c=mix(c,sky(normalize(r),true),clamp(F,0.,1.));
 float id;float t2=march(p+vec3(0,.01,0),normalize(r),8.,id);if(t2>0.)c=mix(c,vec3(.75,.55,.42),clamp(F*1.0,0.,.6));return c;}
bool table(){return O<=2||O==4||O==6||O==8;}
vec3 cam(vec3 ro){return table()?(O==6?vec3(.42,TY+.26,.42):vec3(.36,TY+.17,.5)):ro;}
vec3 world(vec3 ro,vec3 d){ // ro is where the view is seen from, and cam(ro) where the table is seen from
 float id;vec3 co=cam(ro);if(table())ro=vec3(0,1,0);float t=march(co,d,40.,id);
 if(O==5||O==7){ // on the water, with a soft reflection
  if(t>0.&&(ro+d*t).y>0.)return fog(surf(ro+d*t,d,id,t),d,t*.6);
  vec3 c=bg(ro,d);if(d.y<0.){float w=-ro.y/d.y;vec3 p=ro+d*w;vec3 n=normalize(vec3((fbm(p.xz*vec2(3.,9.),4)-.5)*.16,1.,(fbm(p.xz*vec2(3.,9.)+7.,4)-.5)*.22));vec3 r=reflect(d,n);r.y=abs(r.y);float i2,t2=march(p+vec3(0,.01,0),r,14.,i2);if(t2>0.)c=mix(c,surf(p+r*t2,r,i2,t2)*.75,.55*exp(-t2*.12));}return c;}
 if(O==3){float w=(.405-ro.y)/min(d.y,-1e-4);vec3 p=ro+d*w;if(d.y<0.&&(t<0.||w<t)&&p.z<4.50&&p.x<1.27)return poolWater(ro,d,w);}
 if(t>0.)return surf(co+d*t,d,id,t);
 return bg(ro,d);}
vec3 worldFrom(vec3 p,vec3 d){float id,t=march(p,d,40.,id);return t>0.?surf(p+d*t,d,id,t):bg(vec3(0,1,0),d);}
vec3 shot(vec2 fc){
 vec2 u=(fc-vec2(.5,HZ)*R)/R.y;vec3 ro=vec3(0.,1.0,0.),d=normalize(vec3(u,1.45));
 vec3 c=vec3(0);vec3 co=cam(ro);float liq,t=.4;bool hit=false,wet=false;
 if(O<=2){for(int i=0;i<200;i++){vec3 p=co+d*t;float l,g=min(glassMap(p,l),l);if(g<.0004){hit=true;wet=l<.001;break;}t+=g*.8;if(t>3.2)break;}
  if(hit){float id,ts=march(co,d,t,id);if(ts>0.&&ts<t)hit=false;}}
 if(!hit)c=world(ro,d);
 else{vec3 p=co+d*t,n;float l;vec2 e=vec2(.0007,0);
  #define G(q) (min(glassMap(q,l),l))
  n=normalize(vec3(G(p+e.xyy)-G(p-e.xyy),G(p+e.yxy)-G(p-e.yxy),G(p+e.yyx)-G(p-e.yyx)));float x;
  bool drink=glassMap(p,x)>x-.012&&x<.02;
  vec3 rd=normalize(d+(-n)*(drink?.16:.03)*(1.-abs(dot(n,d))*.6));if(drink){rd=normalize(vec3(d.x-n.x*.34,d.y-n.y*.25+.02,d.z));}
  vec3 bh=worldFrom(p+rd*(drink?.26:.02),rd);
  vec3 tint=O==1?vec3(.50,.05,.07):O==2?(p.x>1.1?vec3(.95,.62,.22):vec3(1.,.38,.16)):vec3(1.,.55,.10);
  vec3 glow=O==1?vec3(.07,.004,.008):O==2?(p.x>1.1?vec3(.20,.11,.03):vec3(.34,.09,.03)):vec3(.42,.17,.01);
  if(O==2&&p.x<=1.1){float g=smoothstep(TY+.25,TY+.35,p.y);tint*=mix(vec3(1.15,.55,.45),vec3(1.),g);glow*=mix(.55,1.15,g);}c=drink?bh*tint+glow:bh*.94;
  vec3 r=reflect(d,n);float F=.05+.95*pow(1.-max(dot(-d,n),0.),4.);c=mix(c,env(r),clamp(F*.75,0.,.8));
  vec3 key=normalize(vec3(-.75,.62,-.42));c+=vec3(1.)*pow(max(dot(r,key),0.),220.)*1.6;if(lit()){vec3 k=normalize(flamePos()-p);c+=vec3(1.,.6,.25)*pow(max(dot(r,k),0.),90.)*1.4;}}
 // the air around a flame
 if(lit()||O==7){for(int i=0;i<2;i++){if(i==1&&O!=4)break;vec3 fp=i==1?vec3(.13,TY+.226,1.88):flamePos();vec3 v=fp-co;float m=length(cross(v,d))/length(v);c+=vec3(1.,.50,.20)*(.0011/(m*m+.0016)*.30+.16*exp(-m*9.))*(O==7?.9:.8);}}
 if(O==7){vec3 fp=flamePos();vec3 v=fp-ro;vec2 a=vec2(fp.x/fp.z,(fp.y-ro.y)/fp.z)*1.45;vec2 q=u-a;float side=q.x<0.?1.:.55;float w=abs(q.y+q.x*.10)/(.012+abs(q.x)*.085);c+=vec3(1.,.80,.52)*exp(-w*w*2.)*.42*exp(-abs(q.x)*1.5)*side*smoothstep(0.,.03,abs(q.x));}
 return c;}
void main(){vec2 f=gl_FragCoord.xy+J;vec3 c=shot(f);
 c*=S==1?.80:.66;c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,S==1?1.05:S==4?1.2:1.18);c=max(c,0.);
 c=c*(2.51*c*.62+.03)/(c*.62*(2.43*c*.62+.59)+.14)*.62*1.12;c=pow(clamp(c,0.,1.),vec3(1./2.2)*1.35);o=vec4(c,1);}

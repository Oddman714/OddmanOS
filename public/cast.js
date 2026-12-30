/* The cast: four living 3D characters drawn by one shader, each with its own body, moods and habits. */
(() => {
  const IDS = ['o', 'claude', 'chatgpt', 'grok', 'moon']; // grok is the sun, his own Grok Bot. moon is the quick Grok that keeps it company.
  const FRAG = `precision highp float;
uniform vec4 vp;uniform mat3 R;uniform vec2 pos,gaze,lid;const float tilt=0.;uniform vec3 am[4],mt[3];
uniform float t,ia,ib,m,sq,scl,wide,fx,spin,drops,ring,day,px,glow;uniform vec4 lobe[3];uniform vec3 drop[4],wob,star;uniform mat3 Q;
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
mat2 r2(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float shp(float id,vec3 p){
 if(id<.5)return length(p)-.6;
 if(id<1.5){float up=smoothstep(-.2,1.,p.y),w=(.13*sin(wob.x+p.y*2.)+wob.y)*up*(1.+fx*.8);vec3 q=p;q.x-=w;q.z-=wob.z*up;
  float d=length(q-vec3(0.,-.14,0.))-.53;d=smin(d,length(q-vec3(.03,.33+.05*fx,0.))-.23,.34);return smin(d,length(q-vec3(.02,.6+.18*fx,0.))-.085,.36);}
 if(id<2.5){float d=9.;d=smin(length(p-lobe[0].xyz)-lobe[0].w,length(p-lobe[1].xyz)-lobe[1].w,.2);return smin(d,length(p-lobe[2].xyz)-lobe[2].w,.2);}
 float d;if(id<3.5){float l=length(p.xy),an=atan(p.y,p.x)+.10*sin(t*.55)+spin*.06,pe=cos(an*11.);pe=pe*.5+.5;pe=sqrt(pe+.04)-.2;float R=.545+(.075+.05*max(fx,0.))*pe*smoothstep(.12,.52,l);d=(length(vec3(p.xy*(.56/R),p.z*mix(1.12,1.55,smoothstep(.30,.60,l))))-.56)*.62;return d;}
 vec2 c=vec2(-.355+.03*sin(t*.8),.10);float a=length(vec3(p.xy,p.z*1.16))-.60,b=.462-length(vec3(p.xy-c,p.z*.16));float h=clamp(.5+.5*(a-b)/.11,0.,1.);d=(mix(b,a,h)+.11*h*(1.-h))*.86;return d;}
vec3 loc(vec3 p){p.xy-=pos;p/=scl;p=p*R;return p*vec3(1.-sq*.3,1.+sq*.42,1.-sq*.3);}
float body(vec3 p){
 float d=m<=0.?shp(ia,p):m>=1.?shp(ib,p):mix(shp(ia,p),shp(ib,p),smoothstep(0.,1.,m)),w=4.*m*(1.-m);
 if(w>.001)d+=w*.075*sin(5.*p.x+t*5.)*sin(5.*p.y-t*6.)*sin(4.*p.z+t*4.);
 if(drops>.01)for(int i=0;i<4;i++)d=smin(d,length(p-drop[i])-.13*min(1.,drops*2.),.2);
 return d;}
vec3 rp(vec3 p){return Q*p;}
float halo(vec3 p){if(ring<.02)return 9.;p=rp(p);p.y-=tilt*.62;float r=.95*(.25+.75*ring)*(1.-.38*tilt);vec2 q=vec2(length(p.xz)-r,p.y);return length(q*vec2(.42,1.))-.017*ring;}
vec2 map(vec3 w){vec3 p=loc(w);float a=body(p),b=halo(p);return vec2(min(a,b)*scl,a*scl);}
void pal(float id,out vec3 A,out vec3 B,out vec3 C,out vec3 F){
 if(id<.5){A=vec3(.1,.11,.19);B=vec3(.52,.55,.7);C=vec3(1.);F=vec3(.72,.66,1.);}
 else if(id<1.5){A=vec3(.3,.05,.01);B=vec3(.97,.37,.07);C=vec3(1.,.8,.42);F=vec3(1.,.3,.26);}
 else if(id<2.5){A=vec3(0.,.13,.17);B=vec3(.02,.63,.62);C=vec3(.66,1.,.92);F=vec3(.25,.75,1.);}
 else if(id<3.5){A=vec3(.60,.15,.01);B=vec3(1.,.60,.07);C=vec3(1.,.93,.50);F=vec3(1.,.50,.22);}
 else{A=vec3(.13,.11,.42);B=vec3(.55,.55,1.);C=vec3(.96,.97,1.);F=vec3(.74,.52,1.);}}
float box(vec2 p,vec2 b,float r,float s){p=abs(p)-b+r;return smoothstep(s,-s,length(max(p,0.))+min(max(p.x,p.y),0.)-r);}
vec3 env(vec3 d){vec3 c=mix(vec3(.02,.02,.05),mix(vec3(.2,.21,.32),vec3(.62,.64,.72),day),smoothstep(-.5,1.,d.y));
 float z=max(d.z+.35,.12);vec2 k=d.xy/z;c+=2.6*box(k-vec2(-.6,1.18),vec2(.46,.3),.12,.05);c+=1.2*vec3(.85,.9,1.)*box(k-vec2(1.35,.25),vec2(.13,.85),.1,.12);
 vec3 a=am[0]*smoothstep(.25,-1.,d.x)*(1.-.45*abs(d.y))+am[1]*smoothstep(-.25,1.,d.x)*(1.-.45*abs(d.y))+am[2]*smoothstep(.2,1.,d.y)*.55+am[3]*smoothstep(.15,-1.,d.y)*1.15;
 float sw=.5+.5*sin(d.y*6.5+d.x*1.6+t*.9+.8*sin(d.x*3.-t*.5));c+=a*(.62+.55*sw*sw)*mix(1.05,.72,day)+.05*smoothstep(.1,-1.,d.y); // the swells behind him slide across the shine
 vec3 q0=d-vec3(-.62,-.70,-.36),q1=d-vec3(0.,-.93,-.36),q2=d-vec3(.62,-.70,-.36);c+=(mt[0]*exp(-dot(q0,q0)*7.)+mt[1]*exp(-dot(q1,q1)*7.)+mt[2]*exp(-dot(q2,q2)*7.))*.85; // the small ones below him, wrapped around his lower edge
 return c;}
vec3 soak(vec3 n){return am[0]*max(0.,.25-n.x)+am[1]*max(0.,.25+n.x)+am[2]*max(0.,n.y)*.5+am[3]*max(0.,.2-n.y)*1.1;}
float eye(vec2 p,float s,float id,float l){
 vec2 z=id<.5?vec2(.052,.118):id<1.5?vec2(.072,.106):id<2.5?vec2(.08,.084):id<3.5?vec2(.070,.108):vec2(.068,.112);
 z*=1.+vec2(.1,.24)*wide;z.y=max(z.y*l,.013);float r=min(z.x,z.y);vec2 b=abs(p)-z+r;return length(max(b,0.))+min(max(b.x,b.y),0.)-r;}
vec3 rcol(vec3 q,float lit){float an=atan(q.z,q.x);vec3 ir=.6+.4*cos(an*2.+t*.7+vec3(0.,2.1,4.2));vec3 rc=mix(mix(vec3(.95),ir,.4),mix(vec3(.13,.13,.2),ir*.45,.35),day);return rc*(.35+.75*lit)*(.55+.6*pow(.5+.5*sin(an-spin*2.),3.));}
void main(){
 vec2 u=((gl_FragCoord.xy-vp.xy)/vp.zw*2.-1.)*1.3;vec3 ro=vec3(u*.86,3.),rd=normalize(vec3(u*.05,-1.));
 float s=1.45,mn=9.,ms=3.,mb=9.,rn=9.,rs=3.;vec2 h=vec2(9.);float hit=0.;
 float far=.22+scl*(ring>.02?1.1:.84+.3*max(fx,0.)+.55*drops)*(1.+.7*abs(sq)+.4*m*(1.-m));
 if(length(u*.86+rd.xy*3.-pos)>far){h=map(ro+rd*3.);mb=h.y;}
 else for(int i=0;i<52;i++){h=map(ro+rd*s);mb=min(mb,h.y);if(h.x<h.y&&h.x<rn){rn=h.x;rs=s;}if(h.x<mn){mn=h.x;ms=s;}if(h.x<.0022){hit=1.;break;}s+=max(h.x*.86,.006);if(s>4.6)break;}
 float w=4.*m*(1.-m);vec3 A,B,C,F,A2,B2,C2,F2;pal(ia,A,B,C,F);
 float cov=hit>.5?1.:smoothstep(px*1.6,0.,mn);vec3 o=vec3(0.);float al=0.;
 float dg=9.;
 if(hit>.5){s+=h.x;h=map(ro+rd*s);s+=h.x;}
 vec3 P=ro+rd*(hit>.5?s:ms),L=loc(P),fL=L;vec2 gz=gaze,ld=lid;float met=ia<.5?1.:0.,id=m<.5?ia:ib,op=1.-w*1.1,pxl=px,gk=1.;
 /*mix*/if(m>0.){pal(ib,A2,B2,C2,F2);float k=smoothstep(.3,.56,m+.13*sin(L.y*4.+t*3.)*w+.1*sin(L.x*6.-t*4.)*w);A=mix(A,A2,k);B=mix(B,B2,k);C=mix(C,C2,k);F=mix(F,F2,k);met=mix(met,ib<.5?1.:0.,k);}/*xim*/
 if(cov>0.){
  vec2 e=vec2(.0035+px*.4,0.);vec2 z=vec2(1.,-1.);vec3 n=normalize(z.xyy*map(P+z.xyy*e.x).x+z.yyx*map(P+z.yyx*e.x).x+z.yxy*map(P+z.yxy*e.x).x+z.xxx*map(P+z.xxx*e.x).x);
  float nv=clamp(dot(n,-rd),0.,1.),fr=.045+.955*pow(1.-nv,5.);vec3 rf=reflect(rd,n);bool isR=/*isr*/halo(L)<body(L)/*rsi*/;
  float lit=.5+.5*dot(n,normalize(vec3(-.5,.75,.55)));
  if(isR)o=rcol(rp(L),lit)+min(env(rf),vec3(.62))*(.16+.24*nv);
  else{
   vec3 q=L*(1.-.16*nv);float f=1.5*q.x+1.2*sin(2.9*q.y+t*.45+ia*2.)+.9*sin(2.6*q.z-t*.4)+.8*sin(3.3*q.y-2.4*q.x+t*.3);
   float sw=.5+.5*sin(f*2.3+.6*sin(q.y*6.-t*.5));vec3 c=mix(A,B,.12+.88*smoothstep(.12,.95,sw*.72+lit*.4));c+=C*pow(sw,6.)*mix(.4,.62,met)*(.3+lit);
   c*=.34+.92*lit*lit+.12;c+=B*pow(1.-nv,1.6)*.5*(.4+.6*lit)+F*pow(1.-nv,3.)*.6;c+=C*glow*.25;
   vec3 sk=soak(n);c+=mix(B*.55+.10,vec3(.42),met)*sk*mix(.62,.34,day)*(.35+.65*(1.-nv)); // the color of the room, soaked in where each side faces it
   bool mo=id>3.5;vec3 dr=normalize(fL+(mo?vec3(-.292,.01,.26):vec3(0.,.02,0.)));vec2 fc=vec2(atan(dr.x,dr.z),asin(clamp(dr.y,-1.,1.)))*(mo?.98:.56);if(id>2.5&&id<3.5)c=mix(c,c*vec3(1.02,.60,.34),smoothstep(.50,.06,length(fL.xy))*.75);float ex=.172;float front=smoothstep(-.05,.25,fL.z);
   vec2 fp=fc-vec2(gz.x*.13,.035+gz.y*.1);op=clamp(op,0.,1.);
   float pit=smoothstep(.4,.1,length(fp*vec2(.85,1.15)))*front;c=mix(c,mix(A*1.25+B*.1,vec3(.74,.77,.88)*(.5+.55*lit),met),pit*mix(.62,.72,met)*op);
   float sh=clamp(1.05-lit*1.15,0.,1.);vec2 cell=fract(r2(.785)*fc*46.)-.5;float dot_=smoothstep(.42*sh+.1,.42*sh-.1,length(cell))*smoothstep(.02,.008,pxl);c+=dot_*sh*mix(mix(B,C,.4)*.1,vec3(-.035,-.033,-.012),met);
   vec3 ev=env(rf);c+=ev*fr*1.12+ev*mix(.15,.36,met)*(1.-.45*w)*(1.-.55*pit*op);vec3 hv=normalize(normalize(vec3(-.55,.8,.7))-rd);c+=pow(max(dot(n,hv),0.),90.)*.9*(1.-pit*.7);
   c*=1.-.20*smoothstep(-.35,-1.,n.y)*(1.-.5*day); // his own shade, underneath
   if(op>.05){
    float El=eye(fp+vec2(ex,0.),-1.,id,ld.x*op),Er=eye(fp-vec2(ex,0.),1.,id,ld.y*op),E=min(El,Er),aa=.004+pxl*.62;
    vec3 ec=vec3(.035,.035,.075);
    c+=C*exp(-max(E,0.)*26.)*.2*front*(.6+.4*glow)*(1.-met);
    c=mix(c,ec,smoothstep(aa,-aa,E)*front*op);
    vec2 hl=vec2(-.012,.045*min(ld.x,1.));float c1=min(length(fp+vec2(ex,0.)-hl),length(fp-vec2(ex,0.)-hl));c+=smoothstep(.034,.007,c1)*1.1*front*step(.45,ld.x)*.95*op;}
   if(ring>.05){float ra=smoothstep(px*1.5,px*.1,rn);if(ra>.01)c=mix(c,rcol(rp(loc(ro+rd*rs)),.8)+.12,ra);} // a clean edge where the ring passes in front
   o=c;}
  o=o/(1.+max(max(o.r,max(o.g,o.b))-1.,0.)*.55);al=cov;}
 float g=exp(-max(mb,0.)*(day>.5?10.:7.5)*gk)*(.36+.3*glow)*(ia<.5&&m<.5?.55:1.)*(1.-al)*smoothstep(1.29,.98,max(abs(u.x),abs(u.y)))*smoothstep(1.34,1.,length(u));vec3 gc=mix(B,F,.25);o=o*al+gc*g*(day>.5?.75:1.);float oa=al+(1.-al)*g*(day>.5?.75:.5);
 if(ring>.05){vec3 c=star;vec2 v=abs(u*.86+rd.xy*3.-pos-c.xy);bool beh=c.z<0.&&al>.5&&P.z>c.z;
  if(!beh){float st=sqrt(v.x)+sqrt(v.y),sv=smoothstep(.36,.27,st)*ring;vec3 sc=mix(vec3(1.),.6+.4*cos(t*.9+vec3(0.,2.1,4.2)),.55);if(day>.5)sc*=.72;o=mix(o,sc,sv);oa=max(oa,sv);float gg=exp(-length(v)*15.)*.55*ring*(1.-day*.6);o+=sc*gg;oa=max(oa,min(1.,oa+gg*.5));}}
 vec2 ev=abs((gl_FragCoord.xy-vp.xy)/vp.zw*2.-1.);float ed=smoothstep(1.,.88,max(ev.x,ev.y));gl_FragColor=vec4(o,clamp(oa,0.,1.))*ed;}`;
  // The trade. The same characters and the same light, plus up to three small ones that are liquid while they travel:
  // they melt out of him, stretch along their path, and melt into him. One scene, so the joins are real.
  const swapIn = (src, a, b, to) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw Error('shader hook ' + a); return src.slice(0, i) + to + src.slice(j + b.length); };
  const TRADE = [['uniform mat3 Q;\n', '', `uniform mat3 Q;uniform vec4 ta[3],tb[3],bd[4],hitp,bz;uniform vec3 tc[3],tz;\n`],
    ['vec2 map(vec3 w){', '}', `vec3 tl(vec3 w,vec4 a,vec4 b){vec3 d=w-vec3(a.xy,0.);float s=sqrt(b.z),x=dot(d.xy,b.xy)/b.z,y=dot(d.xy,vec2(-b.y,b.x))*s;d.xy=b.xy*x+vec2(-b.y,b.x)*y;d.z*=s;return d/a.z;}
float tsd(vec3 w,vec4 a,vec4 b,vec3 c){if(a.z<.01)return 9.;float l=length(w-vec3(a.xy,0.)),far=a.z*.95*max(b.z,1.2);if(l>far+.4)return l-far;vec3 q=tl(w,a,b);float d=shp(c.x,q);if(a.w>0.)d=mix(d,length(q)-.56,a.w);return d*a.z*.84;}
float hal2(vec3 p,float g){p=rp(p);float r=.95*(.25+.75*g);vec2 q=vec2(length(p.xz)-r,p.y);return length(q*vec2(.42,1.))-.02*g;}
vec2 map(vec3 w){vec3 p=loc(w);float a=body(p)*scl,b=halo(p)*scl;for(int j=0;j<3;j++){vec3 wz=w-vec3(0.,0.,tz[j]);a=smin(a,tsd(wz,ta[j],tb[j],tc[j]),max(tc[j].y,.001));if(tc[j].z>.02&&ta[j].z>.01)b=min(b,hal2(tl(wz,ta[j],tb[j]),tc[j].z)*ta[j].z);}
 for(int i=0;i<4;i++)if(bd[i].z>.008)a=smin(a,length(w-vec3(bd[i].xy,bz[i]))-bd[i].z,.11);return vec2(min(a,b),a);}`],
    ['if(length(u*.86+rd.xy*3.-pos)>far)', '', `vec2 wp=u*.86+rd.xy*3.;bool nil=length(wp-pos)>far;for(int j=0;j<3;j++)if(ta[j].z>.01&&length(wp-ta[j].xy)<ta[j].z*1.12*max(tb[j].z,1.2)+.12)nil=false;for(int i=0;i<4;i++)if(bd[i].z>.008&&length(wp-bd[i].xy)<bd[i].z+.14)nil=false;\n if(nil)`],
    ['/*mix*/', '/*xim*/', `float d0=max(body(L)*scl,0.),dj[3],dm=d0;for(int j=0;j<3;j++){dj[j]=9.;if(ta[j].z<.01)continue;dj[j]=tsd(P-vec3(0.,0.,tz[j]),ta[j],tb[j],tc[j]);for(int i=0;i<4;i++)if(bd[i].z>.008&&abs(bd[i].w-float(j))<.5)dj[j]=min(dj[j],length(P-vec3(bd[i].xy,bz[i]))-bd[i].z);dj[j]=max(dj[j],0.);dm=min(dm,dj[j]);}
 float wh=exp((dm-d0)*24.);if(m>0.||hitp.z>0.){pal(ib,A2,B2,C2,F2);float r=length(P.xy-hitp.xy)+.055*sin(P.x*9.+t*6.)+.045*sin(P.y*11.-t*7.+P.z*5.),k=smoothstep(.09,-.09,r-hitp.z);A=mix(A,A2,k);B=mix(B,B2,k);C=mix(C,C2,k);F=mix(F,F2,k);met=mix(met,ib<.5?1.:0.,k);}
 float ws=wh,best=wh;A*=wh;B*=wh;C*=wh;F*=wh;met*=wh;L*=wh;for(int j=0;j<3;j++){if(ta[j].z<.01)continue;float wj=exp((dm-dj[j])*24.);if(wj<.002)continue;gk+=(1./ta[j].z-1.)*wj;vec3 q=tl(P-vec3(0.,0.,tz[j]),ta[j],tb[j]);pal(tc[j].x,A2,B2,C2,F2);A+=A2*wj;B+=B2*wj;C+=C2*wj;F+=F2*wj;met+=(tc[j].x<.5?1.:0.)*wj;L+=q*wj;ws+=wj;
  if(wj>best){best=wj;fL=q;gz=tb[j].xy*min(1.,(tb[j].z-1.)*3.)*.8;ld=vec2(tb[j].w);id=tc[j].x;op=smoothstep(.5,.95,wj)*step(.02,tb[j].w);pxl=px/ta[j].z;}}
 ws=max(ws,1e-4);gk=1.+(gk-1.)/ws;A/=ws;B/=ws;C/=ws;F/=ws;met/=ws;L/=ws;`],
    ['/*isr*/', '/*rsi*/', 'map(P).x<map(P).y-1e-5'],
    ['o=rcol(rp(L),lit)', '', 'o=rcol(rp(fL),lit)'],
    [' vec2 ev=abs((gl_FragCoord', '*ed;}', ' gl_FragColor=vec4(o,clamp(oa,0.,1.));}']].reduce((x, [a, b, to]) => swapIn(x, a, b || a, to), FRAG);

  // The crew live in the same light, with bodies of their own that breathe, wave and beat.
  const CREW = ['star', 'cloud', 'clover', 'cube', 'heart', 'shroom', 'ghost', 'gem'], ALL = [...IDS, ...CREW];
  const BODIES = `float sph(vec3 p,vec3 c,float r){return length(p-c)-r;}
float cap(vec3 p,vec3 a,vec3 b,float r){vec3 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r;}
float crew(float id,vec3 p){float l=length(p.xy),an=atan(p.x,p.y);
 if(id<5.5){an+=.07*sin(t*1.3)+.05*sin(t*2.9)*smoothstep(.2,.6,l);float c=pow(.5+.5*cos(an*5.),1.15);float R=.47+(.23+.05*fx)*c*smoothstep(.1,.5,l);vec3 q=p-vec3(0.,-.03,0.);return (length(vec3(q.xy*(.56/R),q.z*mix(1.1,1.5,smoothstep(.25,.6,l))))-.56)*.56;}
 if(id<6.5){float b=.022*sin(t*1.7)+.03*fx,c=.022*sin(t*1.7+2.1),e=.022*sin(t*1.7+4.2);float d=sph(p,vec3(0.,-.02,0.),.46);d=smin(d,sph(p,vec3(-.42-c,-.14,0.),.30+c),.12);d=smin(d,sph(p,vec3(.43+e,-.13,0.),.31+e),.12);d=smin(d,sph(p,vec3(-.21,.27+b,-.02),.30+b),.10);d=smin(d,sph(p,vec3(.24,.30+c,-.04),.26+c),.10);return max(d,-(p.y+.47)*.9);}
 if(id<7.5){vec3 q=p;q.xy=r2(.785)*q.xy;float d=9.;for(int i=0;i<4;i++){float a=float(i)*1.5708+.09*sin(t*1.5+float(i)*2.),k=.30+.02*sin(t*2.1+float(i)*1.6)+.04*fx;d=smin(d,length((q-vec3(cos(a)*k,sin(a)*k,0.))*vec3(1.,1.,1.12))-.335,.07);}return smin(d,sph(p,vec3(0.),.36),.1);}
 if(id<8.5){vec3 q=p;q.xz=r2(.20+.16*sin(t*1.1)*(p.y+.2))*q.xz;q.yz=r2(-.12)*q.yz;q=abs(q)-vec3(.33,.33,.30);return (length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-.20-.03*fx)*.94;}
 if(id<9.5){float h=fract(t*.95),k=1.+(.05+.05*fx)*(exp(-h*9.)*sin(h*22.)+exp(-h*3.)*.35);vec3 q=p/k+vec3(0.,.04,0.);q.x=sqrt(q.x*q.x+.0016);float d=sph(q,vec3(.27,.17,0.),.36);d=smin(d,cap(q,vec3(.20,.08,0.),vec3(0.,-.34,0.),.19),.34);return smin(d,sph(q,vec3(.0,-.02,.02),.36),.12)*k;}
 if(id<10.5){vec3 c=p;c.xy=r2(.07*sin(t*1.4))*c.xy;c.y-=.03*sin(t*2.8)+.05*fx;vec3 q=c-vec3(0.,.19,0.);vec3 e=q/vec3(.625,.4167,.625);float ke=length(e),d=ke*(ke-1.)/max(length(e/vec3(.625,.4167,.625)),.01);d=max(d,-(c.y-.07))-.055;float s=cap(p,vec3(0.,.05,0.),vec3(0.,-.32,0.),.31);return smin(d,s,.05)*.94;}
 if(id<11.5){vec3 q=p-vec3(0.,.12,0.);float dn=smoothstep(.1,-.6,q.y);q.x-=.06*sin(t*1.6+q.y*4.)*dn;q.z-=.03*sin(t*1.9+q.y*3.)*dn;float r=.50+.05*smoothstep(0.,-.6,q.y),b=max(length(q.xz)-r,-q.y-.62-(.055+.03*fx)*cos(atan(q.x,q.z)*6.+t*1.8));float d=q.y>0.?length(q)-.50:b;return (d-.03)*.68;}
 {vec3 q=p;q.xz=r2(.16*sin(t*.9))*q.xz;q=abs(q);float u=p.y-.17,y=u>0.?u*1.15:-u*.74,o=max(max(q.x,q.z),(q.x+q.z)*.7071);float d=(o+y-.56)*.70,k=p.y-.42;return (-smin(-d,-k,.05)-.07)*.94;}
}
vec4 face(float id){return id<5.5?vec4(0.,-.01,.166,1.):id<6.5?vec4(0.,-.02,.176,1.):id<7.5?vec4(0.,.01,.165,1.):id<8.5?vec4(-.01,.01,.17,1.):id<9.5?vec4(0.,.04,.17,1.):id<10.5?vec4(0.,-.17,.118,.6):id<11.5?vec4(0.,.13,.168,1.):vec4(0.,.04,.160,1.);}
void tnt(float id,vec3 L,inout vec3 A,inout vec3 B,inout vec3 C){if(id>9.5&&id<10.5){L.xy=r2(.07*sin(t*1.4))*L.xy;L.y-=.03*sin(t*2.8)+.05*fx;float k=smoothstep(.02,.10,L.y);A=mix(vec3(.46,.34,.26),vec3(.20,.02,.24),k);B=mix(vec3(1.,.90,.78),vec3(.62,.20,.62),k);C=mix(vec3(1.),vec3(1.,.72,1.),k);vec3 u=normalize(L-vec3(0.,.12,0.));float s=0.;for(int i=0;i<6;i++){float a=float(i)*1.05+.35;vec3 w=normalize(vec3(sin(a)*.72,.55+.25*sin(a*2.),cos(a)*.72));s=max(s,smoothstep(.962,.972,dot(u,w)));}s=max(s,smoothstep(.945,.957,u.y));B=mix(B,vec3(1.,.96,.92),s*k);A=mix(A,vec3(.62,.50,.48),s*k);}}
`, HUES = ` if(id>4.5){if(id<5.5){A=vec3(.42,.02,.20);B=vec3(1.,.30,.58);C=vec3(1.,.84,.90);F=vec3(1.,.45,.85);}else if(id<6.5){A=vec3(.20,.34,.60);B=vec3(.66,.84,1.);C=vec3(1.);F=vec3(.62,.80,1.);}else if(id<7.5){A=vec3(.01,.22,.07);B=vec3(.14,.74,.30);C=vec3(.80,1.,.66);F=vec3(.45,1.,.55);}else if(id<8.5){A=vec3(.24,.28,.0);B=vec3(.74,.88,.12);C=vec3(1.,1.,.72);F=vec3(.80,1.,.35);}else if(id<9.5){A=vec3(.36,.0,.04);B=vec3(.94,.10,.17);C=vec3(1.,.70,.66);F=vec3(1.,.30,.42);}else if(id<10.5){A=vec3(.20,.02,.24);B=vec3(.66,.24,.68);C=vec3(1.,.80,1.);F=vec3(.90,.50,1.);}else if(id<11.5){A=vec3(.40,.38,.52);B=vec3(.86,.85,.95);C=vec3(1.);F=vec3(.92,.82,1.);}else{A=vec3(.01,.06,.34);B=vec3(.08,.34,.96);C=vec3(.66,.86,1.);F=vec3(.30,.62,1.);}return;}\n`;
  const CAST = () => Wear.into([['float shp(float id,vec3 p){', BODIES + 'float shp(float id,vec3 p){if(id>4.5)return crew(id,p);'], ['out vec3 F){\n', 'out vec3 F){\n' + HUES], ['/*mix*/', '/*mix*/if(cov>0.)tnt(ia,L,A,B,C);'], ['pal(ib,A2,B2,C2,F2);', 'pal(ib,A2,B2,C2,F2);if(cov>0.)tnt(ib,L,A2,B2,C2);'], ['bool mo=id>3.5;', 'bool mo=id>3.5&&id<4.5;'], ['vec2 fp=fc-vec2(gz.x*.13,.035+gz.y*.1);', 'vec2 fp=fc-vec2(gz.x*.13,.035+gz.y*.1);float pk=1.;if(id>4.5){vec4 k=face(id);ex=k.z;fp=fL.xy-k.xy-gz*vec2(.11,.09)*k.w;pk=id>9.5&&id<10.5?1.8:1.;}'], ['length(fp*vec2(.85,1.15))', 'length(fp*pk*vec2(.85,1.15))'], [':vec2(.068,.112);', ':id<4.5?vec2(.068,.112):id>9.5&&id<10.5?vec2(.052,.082):vec2(.072,.112);']].reduce((s, [a, b]) => { if (!s.includes(a)) throw Error('crew hook ' + a); return s.replace(a, () => b); }, FRAG));

  /* ---------- acting ---------- */
  const { sin, cos, PI, abs, min, max, exp, random } = Math, sm = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, bell = (x) => sin(PI * min(1, max(0, x))), pickOne = (a) => a[Math.floor(random() * a.length)];
  // every clip: [seconds, (o, k 0..1, seconds, rig) => change the pose]
  const CLIPS = {
    look: [2.6, (o, k) => { const x = k < .45 ? -1 : k < .8 ? 1 : 0; o.ex = x; o.yaw += x * .5; o.roll += x * .06; }],
    tiltHead: [2.2, (o, k) => { o.roll += .34 * bell(k); o.wide += .5 * bell(k); }],
    stretch: [2.1, (o, k) => { o.sq += k < .35 ? .35 * bell(k / .35) : -.55 * bell((k - .35) / .65); o.lid *= 1 - .8 * bell(k); o.mouth += .7 * bell((k - .3) / .6); }],
    hop: [1.1, (o, k) => { const j = k < .22 ? 0 : bell((k - .22) / .5); o.sq += k < .22 ? .5 * bell(k / .22) : k < .72 ? -.35 * j : .45 * bell((k - .72) / .28); o.y += .42 * j; o.smile += .6; }],
    twirl: [1.25, (o, k) => { o.turn += sm(0, .85, k) * 2 * PI; o.sq += -.2 * bell(k); o.y += .1 * bell(k); o.smile += .8 * bell(k); }],
    wink: [1, (o, k) => { o.lidR *= 1 - bell(k * 1.3); o.roll -= .16 * bell(k); o.smile += .9 * bell(k); }],
    nod: [1.1, (o, k) => { o.pitch += .32 * sin(k * PI * 4) * (1 - k); }],
    shake: [1, (o, k) => { o.yaw += .5 * sin(k * PI * 6) * (1 - k); }],
    peek: [2.6, (o, k) => { const b = bell(k); o.x += .32 * b; o.roll -= .42 * b; o.ex = .9 * b; o.wide += .7 * b; }],
    // He arrives as a falling drop: flattens, splashes, gathers himself up, and only then opens his eyes and lets the ring out.
    land: [1.5, (o, k, s) => { const e = exp(-s * 4.6); o.sq += .95 * cos(s * 13) * e; o.drops += .74 * exp(-s * 3); o.lid *= s < .3 ? .02 : sm(.3, .48, s); o.spin += 22 * exp(-s * 2.2); o.glow += .7 * e; o.wide += .55 * bell((s - .34) / .7); o.roll += .16 * sin(s * 9) * e; }],
    // He settles out of the ring of light: a soft wobble, eyes open, and the light around him tips over into his ring.
    wake: [1.5, (o, k, s) => { const e = exp(-s * 4.2); o.lid *= s < .08 ? .02 : sm(.08, .26, s); o.spin += 20 * exp(-s * 1.9); o.glow += .8 * e; o.wide += .5 * bell((s - .26) / .7); o.y += .1 * bell(s / .55); o.roll += .1 * sin(s * 8) * e; }],
    ringSpin: [1.9, (o, k) => { o.spin += 15 * bell(k); o.y += .06 * bell(k); o.ex = sin(k * 14) * .8; }],
    orbitGaze: [2.8, (o, k, s, r) => { o.ex = cos(r.spin * 2); o.ey = -sin(r.spin * 2) * .5; o.spin += 3; }],
    flare: [1.3, (o, k) => { o.fx += 1.5 * bell(k); o.glow += 1.3 * bell(k); o.sq += -.28 * bell(k); o.wide += .6 * bell(k); }],
    sway: [3, (o, k, s) => { o.roll += .24 * sin(s * 4.2) * bell(k); o.x += .12 * sin(s * 4.2) * bell(k); o.happy = k > .1 && k < .9 ? 1 : 0; }],
    sneeze: [1.7, (o, k) => { if (k < .55) { o.pitch -= .3 * sm(0, .55, k); o.lid *= 1 - sm(.2, .5, k); o.mouth += sm(.1, .5, k) * .8; o.sq -= .2 * sm(0, .55, k); } else { const b = bell((k - .55) / .3); o.sq += .75 * b; o.fx += 1.8 * b; o.glow += 1.6 * b; o.lid *= k < .7 ? .05 : 1; } }],
    split: [2.4, (o, k) => { o.drops += .9 * bell(k); o.spin += 9 * bell(k); o.wide += .6 * bell(k); }],
    ripple: [1.7, (o, k, s) => { o.fx += .75 * bell(k); o.spin += 8 * bell(k); o.sq += .22 * sin(s * 13) * (1 - k); }],
    bubble: [1.9, (o, k) => { o.sq += .45 * bell(k); o.y += .16 * bell(k); o.mouth += .55 * bell(k); }],
    flip: [1.15, (o, k) => { const j = bell((k - .15) / .65); o.y += .4 * j; o.flip += -2 * PI * sm(.15, .8, k); o.sq += k < .15 ? .5 * bell(k / .15) : k > .8 ? .5 * bell((k - .8) / .2) : -.2 * j; }],
    jolt: [.9, (o, k, s) => { const b = 1 - k; o.x += .07 * sin(s * 71) * b; o.fx += 1.6 * b; o.glow += 1.7 * b; o.wide += b; }],
    snap: [1.3, (o, k) => { const q = Math.floor(k * 3.99); o.roll += [0, .5, -.5, 0][q]; o.yaw += [0, -.4, .4, 0][q]; o.squint += .4; }],
    giggle: [1.3, (o, k, s) => { o.happy = 1; o.sq += .16 * sin(s * 25) * (1 - k); o.roll += .1 * sin(s * 12) * (1 - k); o.mouth += .45 * abs(sin(s * 12)) * (1 - k); o.smile += 1; }],
    startle: [1.1, (o, k) => { const b = exp(-k * 4); o.y += .3 * bell(k * 1.8); o.wide += 1.4 * b; o.sq -= .42 * b; o.mouth += .55 * b; }],
    boing: [1.2, (o, k, s) => { o.sq += .75 * cos(s * 17) * exp(-s * 4.4); o.happy = k > .16 && k < .85 ? 1 : 0; }],
    dizzy: [2.8, (o, k, s) => { const b = 1 - sm(.72, 1, k); o.ex = cos(s * 9) * b; o.ey = sin(s * 9) * b; o.squint += .3 * b; o.roll += .38 * sin(s * 5) * b; o.x += .1 * sin(s * 3.6) * b; o.mouth += .25 * b; }],
    cheer: [1.7, (o, k, s) => { const j = abs(sin(k * PI * 2)); o.y += .32 * j * (1 - k * .5); o.sq += .3 * (.45 - j); o.happy = 1; o.smile += 1; o.mouth += .55 * bell(k); o.turn += sm(.1, .6, k) * 2 * PI; o.glow += bell(k); o.fx += .5 * bell(k); }],
    sad: [2.4, (o, k) => { const b = bell(k); o.pitch += .26 * b; o.sq += .28 * b; o.ey = -.9 * b; o.lid *= 1 - .4 * b; o.smile -= b; }],
    yawn: [3, (o, k) => { const b = bell(k); o.mouth += 1.1 * bell((k - .12) / .6); o.lid *= 1 - .92 * sm(.05, .3, k) * (1 - sm(.66, .82, k)); o.sq -= .32 * bell((k - .1) / .6); o.pitch -= .24 * b; o.roll += .1 * b; if (k > .72) o.sq += .22 * bell((k - .72) / .28); }],
    dance: [3.2, (o, k, s) => { const b = sm(0, .12, k) * (1 - sm(.86, 1, k)), q = s * 6.4; o.x += .17 * sin(q) * b; o.roll -= .3 * sin(q) * b; o.y += .11 * abs(sin(q)) * b; o.sq += .2 * cos(q * 2) * b; o.yaw += .35 * sin(q) * b; o.happy = k > .08 && k < .9 ? 1 : 0; o.smile += b; }],
    fly: [4.2, (o, k, s) => { const b = sm(0, .1, k) * (1 - sm(.86, .96, k)), x = sin(s * 2.1), y = .35 + .55 * sin(s * 3.3 + 1); o.ex = x * b; o.ey = y * b; o.yaw += .42 * x * b; o.pitch -= .22 * y * b; o.wide += .35 * b; if (k > .8) { const j = bell((k - .8) / .16); o.sq += .4 * j; o.mouth += .7 * j; } }],
    melt: [2.7, (o, k, s) => { const d = sm(0, .32, k) * (1 - sm(.52, .62, k)); o.sq += 1.05 * d; o.y -= .24 * d; o.lid *= 1 - .6 * d; o.smile += .5 * d; if (k > .56) { const u = (k - .56) * 2.7; o.sq -= .62 * cos(u * 15) * exp(-u * 4.6); o.y += .22 * bell((k - .56) / .22); o.wide += .6 * (1 - k); } }],
    shiver: [1.5, (o, k, s) => { const b = bell(k); o.x += .022 * sin(s * 62) * b; o.sq += .14 * b; o.squint += .5 * b; o.fx += .5 * b; }],
    loop: [1.9, (o, k) => { const a = sm(.12, .8, k) * 2 * PI, b = bell((k - .06) / .8); o.x += .3 * sin(a) * b; o.y += .2 * (1 - cos(a)) * b; o.roll -= .6 * sin(a) * b; o.sq += k < .14 ? .5 * bell(k / .14) : k > .82 ? .4 * bell((k - .82) / .18) : -.18 * b; o.smile += .8 * b; o.spin += 8 * b; }],
    double: [1.6, (o, k) => { const h = (c, d, a) => { const j = bell((k - c) / d); o.y += a * j; o.sq -= .28 * j; }; h(.1, .32, .2); h(.48, .36, .38); o.sq += .42 * bell(k / .12) + .4 * bell((k - .4) / .1) + .42 * bell((k - .83) / .17); o.smile += .8; o.happy = k > .46 && k < .86 ? 1 : 0; }],
    eyeRoll: [2, (o, k) => { const a = -PI / 2 + sm(.1, .9, k) * 2 * PI, b = bell(k); o.ex = cos(a) * b; o.ey = -sin(a) * b; o.roll += .1 * cos(a) * b; o.squint += .2; }],
    // small private moments, seen now and then
    spy: [3.4, (o, k, s) => { const b = sm(0, .16, k) * (1 - sm(.80, .94, k)); o.y -= .34 * b; o.ex = sin(s * 2.7) * b; o.ey = .55 * b; o.squint += .35 * b; o.wide += .25 * b; if (k > .84) o.y += .16 * bell((k - .84) / .16); }],
    pendulum: [3.6, (o, k, s) => { const b = bell(k), a = sin(s * 3.4) * b; o.x += .26 * a; o.y += .10 * a * a; o.roll -= .42 * a; o.ex = a; o.spin += 2; }],
    doze: [4.4, (o, k, s) => { const d = sm(0, .52, k) * (1 - sm(.66, .70, k)); o.lid *= 1 - .96 * d; o.pitch += .30 * d; o.roll += .20 * d; o.sq += .10 * d + .05 * sin(s * 2) * d; o.spin = 1 - .8 * d; if (k > .66) { const e = exp(-(k - .66) * 16); o.wide += 1.2 * e; o.y += .20 * bell((k - .66) / .16); o.ex = sin((k - .66) * 40) * e; } }],
    inhale: [3, (o, k) => { const a = sm(0, .55, k) * (1 - sm(.62, .74, k)); o.scale *= 1 + .13 * a; o.pitch -= .20 * a; o.glow += .7 * a; o.lid *= 1 - .7 * a; if (k > .62) { const e = exp(-(k - .62) * 11); o.sq += .5 * e * sin((k - .62) * 44); o.fx += .8 * e; } }],
    juggle: [3.2, (o, k, s) => { const b = sm(0, .12, k) * (1 - sm(.84, 1, k)); o.drops += .62 * b; o.spin += 11 * b; o.ex = sin(s * 5.6) * .8 * b; o.ey = (.5 + .4 * cos(s * 5.6)) * b; o.y += .05 * sin(s * 11.2) * b; }],
    corkscrew: [2, (o, k) => { const e = sm(.08, .82, k), b = bell((k - .05) / .85); o.turn += 4 * PI * e; o.y += .30 * b; o.sq += k < .10 ? .4 * bell(k / .10) : -.24 * b + (k > .84 ? .42 * bell((k - .84) / .16) : 0); o.spin += 10 * b; }],
    listenIn: [2.8, (o, k, s) => { const b = bell(k); o.roll += .30 * b; o.x += .10 * b; o.ex = .9 * b; o.ey = .2 * b; o.lidR *= 1 - .35 * b; o.sq += .04 * sin(s * 9) * b; }],
    magnet: [2.6, (o, k, s) => { const a = sm(.05, .42, k) * (1 - sm(.46, .52, k)); o.x += .34 * a; o.sq -= .34 * a; o.squint += .7 * a; o.x += .012 * sin(s * 55) * a; if (k > .48) { const e = exp(-(k - .48) * 8); o.x -= .22 * e * sin((k - .48) * 30); o.sq += .4 * e * cos((k - .48) * 34); o.wide += .8 * e; } }],
    arrive: [1.25, (o, k, s) => { o.sq += .62 * cos(s * 14) * exp(-s * 4.2); o.glow += 1.2 * (1 - k); o.wide += .8 * (1 - k); }]
  };
  const HABITS = { o: ['spy', 'pendulum', 'doze', 'inhale', 'juggle', 'corkscrew', 'listenIn', 'magnet', 'look', 'tiltHead', 'ringSpin', 'orbitGaze', 'eyeRoll', 'double', 'wink', 'yawn', 'peek', 'dance', 'fly', 'loop', 'melt'], claude: ['doze', 'inhale', 'spy', 'magnet', 'listenIn', 'look', 'tiltHead', 'flare', 'sway', 'sneeze', 'double', 'wink', 'dance', 'yawn', 'fly', 'melt', 'shiver'], chatgpt: ['juggle', 'pendulum', 'corkscrew', 'spy', 'inhale', 'look', 'ripple', 'split', 'bubble', 'tiltHead', 'twirl', 'melt', 'peek', 'dance', 'loop', 'yawn'], grok: ['inhale', 'pendulum', 'corkscrew', 'magnet', 'flare', 'look', 'wink', 'twirl', 'tiltHead', 'double', 'sway', 'dance', 'yawn', 'giggle'], moon: ['look', 'sway', 'wink', 'peek', 'tiltHead', 'yawn', 'melt', 'double', 'fly'],
    star: ['twirl', 'hop', 'cheer', 'wink', 'dance', 'loop', 'look'], cloud: ['sway', 'melt', 'yawn', 'look', 'fly', 'stretch', 'tiltHead'], clover: ['twirl', 'giggle', 'tiltHead', 'dance', 'look', 'double'], cube: ['flip', 'snap', 'tiltHead', 'hop', 'look', 'shake'], heart: ['flare', 'sway', 'giggle', 'wink', 'double', 'look', 'dance'], shroom: ['stretch', 'sway', 'sneeze', 'tiltHead', 'look', 'hop', 'yawn'], ghost: ['peek', 'fly', 'loop', 'sway', 'startle', 'look', 'shiver'], gem: ['twirl', 'ringSpin', 'tiltHead', 'snap', 'loop', 'wink'] };
  const POKES = { o: ['boing', 'giggle', 'ringSpin', 'startle', 'twirl'], claude: ['boing', 'giggle', 'flare', 'startle', 'hop'], chatgpt: ['boing', 'split', 'giggle', 'ripple', 'startle'], grok: ['boing', 'flare', 'twirl', 'giggle', 'hop'], moon: ['boing', 'sway', 'giggle', 'startle', 'flip'], star: ['boing', 'twirl', 'cheer', 'giggle'], cloud: ['boing', 'melt', 'giggle', 'startle'], clover: ['boing', 'twirl', 'giggle', 'hop'], cube: ['boing', 'flip', 'jolt', 'giggle'], heart: ['boing', 'flare', 'giggle', 'hop'], shroom: ['boing', 'sneeze', 'giggle', 'hop'], ghost: ['startle', 'peek', 'giggle', 'fly'], gem: ['boing', 'twirl', 'jolt', 'giggle'] };
  const INTRO = { o: 'ringSpin', claude: 'flare', chatgpt: 'ripple', grok: 'flare', moon: 'sway', star: 'twirl', cloud: 'sway', clover: 'giggle', cube: 'flip', heart: 'flare', shroom: 'stretch', ghost: 'peek', gem: 'twirl' };

  class Spring { constructor(v, k, d) { this.v = v; this.k = k; this.d = d; this.s = 0; } to(x, dt) { const n = Math.ceil(dt / .008), h = dt / n; for (let i = 0; i < n; i++) { this.s += ((x - this.v) * this.k - this.s * this.d) * h; this.v += this.s * h; } return this.v; } }
  const S = (v = 0, k = 170, d = 17) => new Spring(v, k, d);
  let env = { day: false, am: [.34, .30, .62, .30, .34, .66, .30, .30, .40, .42, .32, .78], mt: [0, 0, 0, 0, 0, 0, 0, 0, 0], level: 0, calm: false, gaze: [0, 0], touch: -9, busy: 0, dirty: true };
  class Rig {
    constructor(bot) { this.bot = bot; this.to = null; this.m = 0; this.t = random() * 50; this.spin = random() * 6; this.mood = 'idle'; this.clips = []; this.next = .8 + random() * 5; this.blink = 1 + random() * 3; this.bt = 9; this.g = [0, 0]; this.gt = 1; this.pokes = []; this.drag = null; this.idle = 0; this.sp = { x: S(0, 210, 15), y: S(0, 210, 15), sq: S(0, 420, 15), yaw: S(0, 78, 13), pitch: S(0, 82, 13), roll: S(0, 120, 12.5), ex: S(0, 150, 21), ey: S(0, 150, 21), lidL: S(1, 700, 46), lidR: S(1, 700, 46), wide: S(0, 260, 22), mouth: S(0, 500, 34), smile: S(0, 200, 22), fx: S(0, 160, 15), drops: S(0, 120, 16), glow: S(0, 120, 18), tilt: S(0, 130, 13), ring: S(bot === 'o' ? 1 : 0, 130, 15), scale: S(1, 220, 18) }; }
    play(name, over = true) { if (!CLIPS[name]) return; if (over) this.clips = []; this.clips.push({ name, s: 0 }); this.idle = 0; }
    poke() { const n = env.now; this.pokes = this.pokes.filter((x) => n - x < 2.6); this.pokes.push(n); this.idle = 0; if (this.pokes.length > 5) { this.pokes = []; this.play('dizzy'); return 'dizzy'; } const a = POKES[this.bot].filter((x) => x !== this.lastPoke); this.play(this.lastPoke = this.pokes.length === 1 && random() < .5 ? 'boing' : pickOne(a)); return this.lastPoke; }
    morph(id, done) { if (this.to) { this.queue = id === this.to ? null : id; return; } if (id === this.bot) { done && done(); return; } this.queue = null; this.to = id; this.m = 0; this.mk = 0; this.done = done; this.clips = []; }
    setMood(x) { if (x === this.mood) return; const was = this.mood; this.mood = x; this.idle = 0; this.next = 1.6 + random() * 2.4; if (x === 'done') this.play('cheer'); else if (x === 'wait') this.play('startle'); else if (x === 'sad') this.play('sad'); else if (x === 'listen' && was === 'idle') this.play('nod'); }
    step(dt) {
      this.t += dt; this.idle += dt; const o = { x: 0, y: 0, sq: 0, yaw: 0, pitch: 0, roll: 0, ex: null, ey: null, lid: 1, lidR: 1, happy: 0, wide: 0, squint: 0, mouth: 0, smile: 0, fx: 0, drops: 0, glow: 0, tilt: 0, spin: 1, scale: 1, dizzy: 0, turn: 0, flip: 0 }, s = this.t, M = this.mood;
      const br = sin(s * 1.9 + .5 * sin(s * .37)); o.sq += .062 * br; o.y += .022 * br + .024 * sin(s * .83); o.x += .028 * sin(s * .61) + .012 * sin(s * 1.37); o.roll += .05 * sin(s * .71 + 1) + .02 * sin(s * 1.63); o.yaw += .07 * sin(s * .53); o.fx += .07 * (1 + sin(s * 1.27));
      if (M === 'think') { o.ex = .75 * sin(s * .9); o.ey = .85; o.roll += .13 * sin(s * 1.4); o.spin += 3.5; o.fx += .28 + .2 * sin(s * 3); o.glow += .35 + .3 * sin(s * 3.2); o.squint += .12; }
      else if (M === 'work') { o.y += .055 * abs(sin(s * 4.4)); o.sq += .11 * sin(s * 8.8); o.ex = .55 * sin(s * 2.6); o.ey = -.45; o.squint += .42; o.spin += 6; o.fx += .45 + .3 * sin(s * 6); o.glow += .6; }
      else if (M === 'listen') { o.pitch += .1; o.wide += .55; o.roll += .1 * sin(s * 1.6); o.sq += env.level * .3; o.scale *= 1 + env.level * .05; o.glow += env.level; }
      else if (M === 'speak') { const l = max(0, .5 + .5 * sin(s * 13.1) * sin(s * 7.3) + .25 * sin(s * 21)); o.mouth += .16 + .75 * l * (sin(s * 1.9) > -.8 ? 1 : .1); o.smile += .35; o.pitch += .09 * sin(s * 3.4); o.yaw += .16 * sin(s * 1.3); o.sq -= .07 * l; o.glow += .5 * l; }
      else if (M === 'wait') { o.y += .1 * max(0, sin(s * 4)); o.sq += .12 * sin(s * 8); o.wide += .85; o.ex = 0; o.ey = .1; }
      else if (M === 'done') { o.smile += .7; o.happy = sin(s * .9) > -.2 ? 1 : 0; }
      else if (M === 'sad') { o.ey = -.6; o.smile -= .5; o.squint += .25; o.pitch += .1; }
      else if (M === 'sleep') { o.lid = .04; o.sq += .12 + .09 * sin(s * 1.1); o.pitch += .2; o.roll += .1; o.spin = .25; o.mouth += .1 + .1 * sin(s * 1.1); }
      if (M === 'idle' || M === 'done') { this.next -= dt; if (this.next <= 0 && !this.clips.length && !env.calm) { this.next = 2.6 + random() * 3.6; this.play(this.lastHabit = pickOne(HABITS[this.bot].filter((x) => x !== this.lastHabit))); } }
      if (o.ex === null) { this.gt -= dt; if (env.now - env.touch < 2.2) this.g = [this.g[0] + (env.gaze[0] - this.g[0]) * min(1, dt * 5), this.g[1] + (env.gaze[1] - this.g[1]) * min(1, dt * 5)]; else if (this.gt <= 0) { this.gt = .5 + random() * 1.9; if (random() < .4) this.blink = 0; this.g = random() < .45 ? [0, 0] : [random() * 1.8 - .9, random() * 1.1 - .45]; } o.ex = this.g[0]; o.ey = this.g[1]; o.yaw += this.g[0] * .34; o.pitch -= this.g[1] * .18; o.roll += this.g[0] * .04; }
      for (const c of this.clips) { c.s += dt; const [d, f] = CLIPS[c.name]; f(o, min(1, c.s / d), c.s, this); } this.clips = this.clips.filter((c) => c.s < CLIPS[c.name][0]);
      this.blink -= dt; if (this.blink <= 0) { this.blink = random() < .2 ? .28 : 1.6 + random() * 3.6; this.bt = 0; } this.bt += dt; if (this.bt < .13 && M !== 'sleep') o.lid *= .03;
      if (this.duo) o.x += { grok: -.2, moon: .2 }[this.to || this.bot] || 0; // room for the other one beside him
      if (this.fit) { this.fk = (this.fk ?? 0) + ((this.fit[2] ? 1 : 0) - (this.fk ?? 0)) * min(1, dt * 7); o.scale *= 1 + (this.fit[0] - 1) * this.fk; if (o.y > 0 && this.fit[1]) o.y *= 1 - .42 * this.fk; o.y += this.fit[1] * this.fk; } // a little shorter with a hat on, so there is room for it to fly
      if (this.drag) { o.x += this.drag[0]; o.y += this.drag[1]; const l = Math.hypot(...this.drag); o.roll -= this.drag[0] * .7; o.sq -= min(.5, l * .55); o.wide += .7; }
      const T = this.tr && !this.tr.many ? this.tr : null; if (T) T.pose(o, this); else if (this.to) { this.mk += dt / (env.calm ? .3 : this.queue ? .3 : .74); const k = min(1, this.mk); this.m = sm(.05, .9, k); const w = 4 * this.m * (1 - this.m); o.sq += k < .2 ? .75 * bell(k / .4) : -.45 * w; o.turn += sm(.05, .95, k) * 2 * PI; o.drops += w * .85; o.spin += 24 * bell(k); o.glow += w * 1.4; o.scale *= 1 - .14 * w; this.ringTo = this.bot === 'o' ? 1 - sm(.05, .5, k) : this.to === 'o' ? sm(.55, 1, k) : 0; if (k >= 1) { this.bot = this.to; this.to = null; this.m = 0; o.turn = 0; const d = this.done, q = this.queue, me = this.bot; this.done = this.queue = null; if (q && q !== me) this.morph(q); else { this.play('arrive'); setTimeout(() => { if (this.mood === 'idle' && this.bot === me && !this.to) this.play(INTRO[me]); }, 1000); } d && d(); } }
      else { this.soft = max(0, (this.soft || 0) - dt); this.ringTo = this.bot === 'o' && this.soft < .72 ? 1 : 0; } if (T) T.ring(this);
      if (o.happy) { o.lid *= .5; o.wide += .55; o.ey = min(1, o.ey + .25); } // joy: the eyes squash up
      const p = this.sp;
      // weight: the body leans into sideways motion and stretches along fast vertical motion
      { o.roll -= max(-.3, min(.3, p.x.s * .09)); o.sq -= max(-.05, min(.3, abs(p.y.s) * .075)); }
      p.yaw.to(o.yaw, dt); p.roll.to(o.roll, dt); this.turn = o.turn; this.flip = o.flip;
      p.x.to(o.x, dt); p.y.to(o.y, dt); p.sq.to(max(-.75, min(.8, o.sq)), dt); p.pitch.to(o.pitch, dt); p.ex.to(o.ex, dt); p.ey.to(o.ey, dt); p.lidL.to(o.lid * (1 - .55 * min(1, o.squint)), dt); p.lidR.to(o.lid * o.lidR * (1 - .55 * min(1, o.squint)), dt); p.scale.to(o.scale, dt);
      for (const k of ['wide', 'fx', 'drops', 'glow']) p[k].to(o[k], dt); p.ring.to(this.ringTo, dt); this.spin += dt * o.spin * .55;
    }
    uniforms(g, U, vp, small) {
      const p = this.sp, i = (x) => ALL.indexOf(x), yaw = p.yaw.v + (this.turn || 0), roll = p.roll.v + (this.flip || 0), cy = cos(yaw), sy = sin(yaw), cx = cos(p.pitch.v), sx = sin(p.pitch.v), cz = cos(roll), sz = sin(roll);
      // R = Rz * Rx * Ry, column major
      const R = [cz * cy - sz * sx * sy, sz * cy + cz * sx * sy, -cx * sy, -sz * cx, cz * cx, sx, cz * sy + sz * sx * cy, sz * sy - cz * sx * cy, cx * cy]; g.uniformMatrix3fv(U.R, false, R);
      g.uniform4f(U.vp, ...vp); g.uniform2f(U.pos, p.x.v, p.y.v); g.uniform2f(U.gaze, max(-1.1, min(1.1, p.ex.v)), max(-1.1, min(1.1, p.ey.v))); g.uniform2f(U.lid, max(0, p.lidL.v), max(0, p.lidR.v)); g.uniform3fv(U.am, env.am); g.uniform3fv(U.mt, env.mt);
      const f = { t: this.t % 1000, ia: i(this.bot), ib: i(this.to || this.bot), m: this.m, sq: p.sq.v, scl: max(.05, p.scale.v) * (1 + (small ? .24 : .14) * (1 - min(1, max(0, p.ring.v))) + (small ? .08 : 0)), wide: max(0, p.wide.v), fx: max(-.2, min(1.8, p.fx.v)), spin: this.spin % (PI * 200), drops: max(0, p.drops.v), ring: max(0, min(1.1, p.ring.v)), day: env.day ? 1 : 0, px: 2.24 / vp[2], glow: max(0, p.glow.v) };
      for (const k in f) g.uniform1f(U[k], f[k]);
      const T = f.t, A = [], D = [], r1 = -.4 + .1 * sin(T * .62), r2 = -.32 + .07 * sin(T * .47 + 1), ca = cos(r1), sa = sin(r1), cb = cos(r2), sb = sin(r2);
      for (let n = 0; n < 3; n++) { const a = f.spin * .35 + n * 2.0944, k = .25 * (1 + .45 * f.fx); A.push(k * cos(a), k * sin(a), .09 * sin(a * 2 + T), .37 + .018 * sin(T * 1.9 + n * 2) - .03 * f.fx); }
      for (let n = 0; n < 4; n++) { const k = n * 1.571 + T * 2.6, w = .42 + .5 * f.drops; D.push(cos(k) * w, sin(k * 1.13 + .6) * w, .55 * sin(k * .9) * w); }
      const Q = [ca, -cb * sa, sb * sa, sa, cb * ca, -sb * ca, 0, sb, cb], rr = .95 * (.25 + .75 * f.ring), c = [cos(f.spin * 2) * rr, 0, sin(f.spin * 2) * rr], h = [1 - f.sq * .3, 1 + f.sq * .42, 1 - f.sq * .3], l = [0, 1, 2].map((n) => (Q[n * 3] * c[0] + Q[n * 3 + 1] * c[1] + Q[n * 3 + 2] * c[2]) / h[n]);
      g.uniform4fv(U.lobe, A); g.uniform3fv(U.drop, D); g.uniform3f(U.wob, T * 2.3 % (2 * PI), .07 * sin(T * 4.1), .06 * sin(T * 1.9)); g.uniformMatrix3fv(U.Q, false, Q); g.uniform3f(U.star, ...[0, 1, 2].map((n) => (R[n] * l[0] + R[n + 3] * l[1] + R[n + 6] * l[2]) * f.scl));
    }
  }

  /* ---------- puppets: every small character ----------
     A 3D body rendered ahead of time, with the eyes as separate parts on top. Each part glides on the phone's compositor, so nothing is drawn frame by frame. */
  const CELL = 256, REST = { t: 12.3, spin: 2.2 }, sheets = {}; let root, booted = false;
  const sheet = (n) => sheets[n] ||= (() => { const im = new Image(), o = { im, ok: false }; o.wait = new Promise((r) => { im.onload = () => { o.ok = true; r(); }; im.onerror = r; }); im.src = (window.ART || {})[n] || n + '.webp'; return o; })(), theme = () => env.day ? 'day' : 'night';
  const spring = (t, w, z) => { const d = w * Math.sqrt(1 - z * z); return 1 - exp(-z * w * t) * (cos(d * t) + z * w / d * sin(d * t)); };
  // Bounces are written out as plain keyframes. iPhones only run an animation on the smooth path if its easing never overshoots, so the overshoot lives in the frames.
  const film = (n, ms, f) => ({ ms, frames: Array.from({ length: n + 1 }, (_, i) => ({ transform: f(i / n, i / n * ms / 1000) })) }), fx2 = (v) => +v.toFixed(4);
  const pose = (x, y, r, sx, sy, sk = 0) => `translate(${fx2(x)}%,${fx2(y)}%) rotate(${fx2(r)}deg) skewX(${fx2(sk)}deg) scale(${fx2(sx)},${fx2(sy)})`;
  const FILMS = {
    boing: film(36, 900, (k, s) => { const q = .3 * cos(s * 18) * exp(-s * 4.6); return pose(0, q * 14, 0, 1 + q, 1 - q); }),
    hop: film(36, 860, (k) => { const j = k < .2 ? 0 : bell((k - .2) / .46), q = k < .2 ? .2 * bell(k / .2) : k > .64 ? .19 * cos((k - .64) * 26) * exp(-(k - .64) * 9) * sm(.64, .68, k) : -.1 * j; return pose(0, -40 * j + q * 26, 5 * sin(j * 3), 1 + q, 1 - q); }),
    spin: film(40, 1000, (k) => { const e = sm(.14, .78, k), b = bell((k - .12) / .68), q = k < .14 ? .18 * bell(k / .14) : k > .78 ? .16 * bell((k - .78) / .22) : 0; return pose(0, -30 * b + q * 24, 360 * e, 1 + q - .06 * b, 1 - q - .06 * b); }),
    shake: film(32, 700, (k) => pose(10 * sin(k * PI * 6) * (1 - k), 0, 7 * sin(k * PI * 6) * (1 - k), 1, 1)),
    giggle: film(40, 1100, (k, s) => { const q = .075 * sin(s * 27) * (1 - k); return pose(0, q * 20, 8 * sin(s * 13.5) * (1 - k), 1 + q, 1 - q); }),
    tilt: film(30, 1500, (k) => { const b = sm(0, .28, k) * (1 - sm(.66, 1, k)); return pose(4 * b, -2 * b, 15 * b, 1, 1); }),
    peek: film(34, 1700, (k) => { const b = sm(0, .22, k) * (1 - sm(.7, 1, k)); return pose(17 * b, -3 * b, 17 * b, 1 - .03 * b, 1 + .05 * b); }),
    peekL: film(34, 1700, (k) => { const b = sm(0, .22, k) * (1 - sm(.7, 1, k)); return pose(-17 * b, -3 * b, -17 * b, 1 - .03 * b, 1 + .05 * b); }),
    stretch: film(36, 1700, (k) => { const q = k < .3 ? .15 * bell(k / .3) : -.17 * bell((k - .3) / .5) + (k > .8 ? .08 * bell((k - .8) / .2) : 0); return pose(0, q * 34, 0, 1 + q, 1 - q); }),
    dance: film(60, 2400, (k, s) => { const b = sm(0, .1, k) * (1 - sm(.86, 1, k)), q = s * 7.85; return pose(11 * sin(q) * b, -11 * abs(sin(q)) * b, 12 * sin(q) * b, 1 + .07 * cos(q * 2) * b, 1 - .07 * cos(q * 2) * b); }),
    melt: film(44, 1800, (k) => { const d = sm(0, .34, k) * (1 - sm(.5, .58, k)), u = max(0, k - .55) * 1.8, q = .34 * d - (k > .55 ? .22 * cos(u * 17) * exp(-u * 5) : 0); return pose(0, q * 36, 0, 1 + q, 1 - q); }),
    droop: film(34, 2300, (k) => { const b = sm(0, .7, k) * (1 - sm(.76, .82, k)), w = k > .78 ? sin((k - .78) * 60) * (1 - k) * 22 : 0; return pose(w, 5 * b, 16 * b + w, 1 + .04 * b, 1 - .06 * b); }),
    pop: film(32, 720, (k, s) => { const v = max(.02, spring(s, 13, .5)); return pose(0, 0, 0, v, v); }),
    swap: film(34, 700, (k) => { const s = k * .7, a = k < .2 ? 1 - .82 * sm(0, .2, k) : .18 + .82 * spring(s - .14, 16, .46); return pose(0, 0, k < .2 ? 90 * sm(0, .2, k) : -90 * (1 - spring(s - .14, 14, .6)), max(.05, a), max(.05, a)); }),
    nod: film(28, 760, (k) => pose(0, 8 * sin(k * PI * 4) * (1 - k), 0, 1, 1)),
    // The moon's own moves, measured in its own size, with the sun sitting just to its left.
    boop: film(34, 900, (k) => { const b = sm(0, .22, k) * (1 - sm(.36, .80, k)), q = k > .3 ? .10 * cos((k - .3) * 30) * exp(-(k - .3) * 8) : 0; return pose(-13 * b, 2 * b, -12 * b, 1 - q, 1 + q); }),
    orbit: film(72, 2900, (k) => { const e = k * k * (3 - 2 * k), a = -2 * PI * e, x = -26 + 26 * cos(a), y = 15 * sin(a), z = 1 + .20 * -sin(a); return pose(x, -y, 16 * sin(a), z, z); }),
    orbitBig: film(80, 3200, (k) => { const e = k * k * (3 - 2 * k), a = -2 * PI * e, x = -24 + 24 * cos(a), y = 17 * sin(a), z = 1 + .22 * -sin(a); return pose(x, -y, 14 * sin(a), z, z); }),
    eclipse: film(56, 2300, (k) => { const b = sm(0, .26, k) * (1 - sm(.66, .92, k)), q = k > .9 ? .05 * sin((k - .9) * 60) * (1 - k) * 10 : 0; return pose(-19 * b, 0, -10 * b, 1 + .06 * b - q, 1 + .06 * b + q); }),
    rise: film(48, 1150, (k, s) => { const v = spring(s, 8, .62); return pose(-30 * (1 - v), 16 * (1 - v), -50 * (1 - v), max(.02, .15 + .85 * v), max(.02, .15 + .85 * v)); }),
    // new ones for the small ones
    float: film(70, 3200, (k, s) => { const b = sm(0, .22, k) * (1 - sm(.70, .90, k)), q = k > .88 ? .12 * cos((k - .88) * 60) * exp(-(k - .88) * 26) : 0; return pose(5 * sin(s * 2.1) * b, -26 * b - 3 * sin(s * 3.4) * b, 7 * sin(s * 1.7) * b, 1 + q, 1 - q); }),
    pendulum: film(64, 2800, (k, s) => { const a = sin(s * 4.2) * bell(k); return pose(15 * a, 5 * a * a, 17 * a, 1, 1); }),
    spy: film(54, 2600, (k) => { const b = sm(0, .16, k) * (1 - sm(.78, .86, k)), q = k > .84 ? .16 * cos((k - .84) * 40) * exp(-(k - .84) * 20) : 0; return pose(0, 15 * b - 16 * bell((k - .80) / .16), 0, 1 + .12 * b - q, 1 - .15 * b + q); }),
    doze: film(76, 3600, (k, s) => { const d = sm(0, .55, k) * (1 - sm(.64, .67, k)), e = k > .64 ? exp(-(k - .64) * 14) : 0; return pose(7 * d + 5 * e * sin((k - .64) * 90), 4 * d - 13 * bell((k - .64) / .12), 19 * d, 1 + .03 * sin(s * 2) * d, 1 - .03 * sin(s * 2) * d); }),
    corkscrew: film(48, 1300, (k) => { const e = sm(.10, .80, k), b = bell((k - .06) / .82), q = k < .12 ? .2 * bell(k / .12) : k > .82 ? .2 * bell((k - .82) / .18) : 0; return pose(9 * sin(e * 4 * PI) * b, -34 * b + q * 24, 12 * sin(e * 4 * PI), Math.max(.12, abs(cos(e * 2 * PI))) * (1 + q), 1 - q); }),
    inhale: film(56, 2400, (k) => { const a = sm(0, .55, k) * (1 - sm(.60, .70, k)), e = k > .62 ? .14 * sin((k - .62) * 46) * exp(-(k - .62) * 12) : 0; return pose(0, -5 * a, 0, 1 + .15 * a + e, 1 + .15 * a - e); }),
    magnet: film(56, 2100, (k, s) => { const a = sm(.04, .42, k) * (1 - sm(.46, .52, k)), e = k > .48 ? exp(-(k - .48) * 9) : 0; return pose(20 * a + .8 * sin(s * 50) * a - 13 * e * sin((k - .48) * 30), 0, 9 * a, 1 + .16 * a - .10 * e * cos((k - .48) * 34), 1 - .14 * a + .10 * e * cos((k - .48) * 34)); }),
    tap: film(14, 260, (k) => { const q = .07 * bell(k); return pose(0, q * 40, 0, 1 + q, 1 - q); })
  };
  const AS = { cheer: 'hop', flip: 'spin', twirl: 'spin', startle: 'hop', dizzy: 'shake', jolt: 'shake', arrive: 'pop', flare: 'boing', ripple: 'boing', split: 'boing', ringSpin: 'tilt', sad: 'nod', loop: 'spin', double: 'hop', yawn: 'stretch' };
  const FACES = { float: 'happy', pendulum: 'happy', spy: 'squint', doze: 'sleepy', corkscrew: 'laugh', inhale: 'wide', magnet: 'squint', boop: 'happy', rise: 'wide', giggle: 'laugh', cheer: 'laugh', dance: 'happy', startle: 'wide', dizzy: 'wide', shake: 'squint', sad: 'sad', stretch: 'yawn', melt: 'squint', tilt: 'wide', peek: 'wide', peekL: 'wide', droop: 'sleepy', nod: 'plain' };
  const roll = (el, f, x) => { if (env.calm || !el?.animate) return null; const F = FILMS[f]; return el.animate(F.frames, { duration: F.ms, easing: 'linear', ...x }); };
  const SOLO = { o: ['tilt', 'nod', 'stretch', 'peek'], claude: ['stretch', 'melt', 'giggle', 'tilt', 'nod', 'doze', 'spy', 'inhale', 'magnet'], chatgpt: ['melt', 'boing', 'tilt', 'dance', 'pendulum', 'corkscrew', 'float', 'spy'], grok: ['spin', 'giggle', 'tilt', 'stretch', 'inhale', 'float', 'magnet', 'corkscrew'], moon: ['tilt', 'nod', 'peek', 'melt', 'float', 'doze', 'pendulum'] };
  const GLOW = { o: [.62, .62, .80], claude: [1, .46, .12], chatgpt: [.08, .82, .74], grok: [1, .72, .16], moon: [.50, .46, 1], star: [1, .38, .64], cloud: [.56, .76, 1], clover: [.22, .80, .40], cube: [.74, .84, .14], heart: [1, .24, .30], shroom: [.76, .34, .80], ghost: [.76, .72, .96], gem: [.22, .46, 1] };
  const pups = new Set(), pupOf = new WeakMap(), PARTS = '<i class="pl"><i class="mv"><i class="ac"><i class="skin"><i class="lt a"></i><i class="lt b"></i><i class="lt c"></i><i class="lt d"></i></i><i class="fc"><b class="ey l"></b><b class="ey r"></b></i><i class="wr"><i></i></i></i></i><u class="prop"></u></i>';
  // The small ones wear the same things, drawn by the same shader for that very body and laid over it. Each still hops, tips and settles by itself.
  const WEARS = Wear.LIST, EDGE = 2.626 * Wear.FZ, HATS = { beanie: 1, beret: 1.1, crown: .8, flower: 1.2, bow: 1.1, phones: .5, glasses: .4, sprout: 1.3 };
  const wob = {}, wobble = (w) => wob[w] ||= film(46, 1150, (k, t) => { const a = HATS[w], up = bell(t / .34) * .085 + bell((t - .34) / .20) * .028 * (t > .34) + bell((t - .54) / .13) * .009 * (t > .54), e = exp(-t * 3.4) * min(1, t * 14); return `translate(0,${fx2(-up * 100 * a / Wear.FZ)}%) rotate(${fx2(13 * a * sin(t * 15) * e)}deg) scale(${fx2(1 + .05 * sin(t * 19) * e)},${fx2(1 - .07 * a * sin(t * 19) * e)})`; });
  class Pup {
    constructor(c) { this.c = c; this.bot = ''; this.mood = ''; this.q = []; this.left = 0; c.innerHTML = PARTS; const f = (x) => c.querySelector(x); this.pl = f('.pl'); this.prop = f('.prop'); this.job = ''; this.mv = f('.mv'); this.ac = f('.ac'); this.bd = f('.skin'); this.fc = f('.fc'); this.wr = f('.wr'); this.on_ = 'none'; this.l = f('.l'); this.r = f('.r'); this.lid = [1, 1]; this.wide = 0; this.tl = 0; this.gz = [0, 0]; this.pace = .8 + random() * .5; this.mv.style.animationDelay = -(random() * 6).toFixed(2) + 's'; this.bd.style.animationDelay = -(random() * 9).toFixed(2) + 's'; }
    // eyes lead, the body follows a touch later
    gaze(x, y, ms = 380) { this.gz = [x, y]; this.fc.style.transitionDuration = Math.round(ms * this.pace) + 'ms'; const z = this.bot === 'moon' ? .5 : 1; if (this.on_.startsWith('glasses')) { this.wr.style.transitionDuration = this.fc.style.transitionDuration; this.wr.style.translate = `${fx2(x * .075 * z)}em ${fx2(-y * .05 * z)}em`; } this.fc.style.transform = `translate(${fx2(x * .11 * z)}em,${fx2(-y * .085 * z)}em) scale(${fx2(1 - abs(x) * .13)},${fx2(1 - abs(y) * .07)})`; }
    eyes() { const w = this.wide, f = (e, v, r) => { e.style.transform = `rotate(${r}deg) scale(${fx2(1 + w * .14 + max(0, 1 - v) * .26)},${fx2(max(.09, v) * (1 + w * .24))})`; }, a = this.tl; f(this.l, this.lid[0], a); f(this.r, this.lid[1], -a); }
    lids(a, b = a) { this.lid = [a, b]; this.eyes(); }
    // [lids, how wide, tilt]: every feeling is just the two eyes changing shape
    look(n) { const [l, w, t] = { happy: [.52, .6, -9], laugh: [.36, .7, -12], wide: [1, 1, 0], squint: [.48, 0, 6], sad: [.72, 0, 16], sleepy: [.18, 0, 0], yawn: [.1, 0, 0], curious: [[1, .6], .3, 0], sly: [[.42, .42], .2, 14] }[n] || [1, 0, 0]; this.wide = w; this.tl = t; Array.isArray(l) ? this.lids(...l) : this.lids(l); }
    rest() { this.wide = this.tl = 0; this.lids(1); }
    // Someone touched the screen. Each one notices in its own time, glides over, and now and then one is busy with something else.
    notice(x, y) { this.seen = [x, y]; if (this.later) return; const c = this.c.getBoundingClientRect(), far = Math.hypot(x - c.x - c.width / 2, y - c.y - c.height / 2); this.later = setTimeout(() => { this.later = 0; if (!this.c.isConnected || this.held || !['idle', 'listen', 'wait'].includes(this.mood)) return; const b = this.c.getBoundingClientRect(), dx = this.seen[0] - b.x - b.width / 2, dy = this.seen[1] - b.y - b.height / 2, l = Math.hypot(dx, dy) || 1, k = min(1, l / 230); this.do([() => { this.rest(); this.gaze(dx / l * k, -dy / l * k, 460); }, 900 + random() * 900], ...(random() < .5 ? this.blink() : [])); }, 60 + far * .5 + random() * 260); }
    do(...q) { this.q = q; this.left = 0; this.next(); }
    next() { if (!this.q.length) this.think(); const [f, ms] = this.q.shift(); this.left = ms; f?.(); }
    blink(to = 1) { return [[() => this.lids(.06), 95], [() => this.lids(to), 90]]; }
    think() {
      const R = random, q = this.q, M = this.mood, hold = (a, b) => a + R() * (b - a), g = (x, y, t) => () => this.gaze(x, y, t);
      if (M === 'think') { const s = R() < .5 ? -1 : 1; q.push([() => { this.lids(.8); this.gaze(s * .75, .95, 520); }, hold(700, 1400)]); if (R() < .5) q.push(...this.blink(.8)); }
      else if (M === 'work' && this.job === 'read') { for (let i = 0; i < 4; i++) q.push([() => { this.lids(.7); this.gaze(-.7 + i * .45, -.5, 260); }, 250]); q.push([() => { this.lids(.7); this.gaze(-.7, -.65, 200); }, 180]); if (R() < .2) q.push(...this.blink(.7)); }
      else if (M === 'work' && (this.job === 'search' || this.job === 'app')) { const s = R() < .5 ? -1 : 1; q.push([() => { this.wide = .7; this.lids(1); this.gaze(s, .1, 420); }, hold(500, 800)], [() => this.gaze(-s, .3, 480), hold(500, 800)]); if (R() < .3) q.push(...this.blink()); }
      else if (M === 'work' && this.job === 'paint') { for (let i = 0; i < 6; i++) q.push([g(cos(i * 1.047) * .6, -.25 + sin(i * 1.047) * .4, 240), 170]); if (R() < .4) q.push([() => { this.lids(1, .35); this.gaze(0, 0, 300); }, 650], [() => this.lids(1), 80]); }
      else if (M === 'work') { q.push([() => { this.lids(.66); this.gaze(hold(-.8, .8), -.75, 170); }, hold(190, 460)]); if (R() < .14) q.push(...this.blink(.66)); }
      else if (M === 'speak') { q.push([() => { this.wide = hold(.1, .7); this.lids(hold(.78, 1)); }, hold(110, 210)]); if (R() < .16) q.push([g(hold(-.5, .5), hold(-.1, .35)), 80], ...this.blink()); }
      else if (M === 'listen') { q.push([() => { this.wide = .8; this.lids(1); this.gaze(hold(-.2, .2), .15, 420); }, hold(900, 2200)], ...this.blink()); }
      else if (M === 'wait') { q.push([() => { this.wide = 1; this.lids(1); this.gaze(0, .1, 260); }, hold(900, 1600)], ...this.blink()); if (R() < .4) q.push([g(hold(-.9, .9), 0), 420]); }
      else if (M === 'done') q.push([() => { this.look('happy'); this.gaze(0, .1); }, hold(1500, 2400)], [() => this.look('plain'), hold(900, 1700)], ...this.blink());
      else if (M === 'sad') q.push([() => { this.look('sad'); this.gaze(hold(-.4, .4), -.9, 700); }, hold(1500, 2600)], ...this.blink(.7));
      else if (M === 'sleep') q.push([() => { this.lids(.06); this.gaze(.1, -.5, 1400); }, 2600], [() => this.lids(.12), 2200]);
      else {
        const n = this.near(), x = hold(-1, 1), y = hold(-.5, .75), k = R();
        if (n && k < .07) for (let i = 0; i <= 8; i++) q.push([g(cos(i * .785 - 1.57) * .8 * (i < 8), sin(i * .785 - 1.57) * .8 * (i < 8), 190), 110]); // a slow roll of the eyes
        else if (n && k < .13) q.push([() => { this.lids(.07, 1); this.tl = 0; }, 240], [() => this.rest(), 200]); // a wink
        else if (n && k < .22) q.push([() => { this.look('curious'); this.gaze(x, .3, 420); }, hold(900, 1700)], [() => this.rest(), 60]);
        else if (n && k < .28) q.push([() => { this.look('sly'); this.gaze(x > 0 ? 1 : -1, 0, 700); }, hold(900, 1500)], [() => this.rest(), 60]);
        else if (n && k < .4 && !this.held) q.push([() => { roll(this.ac, pickOne(SOLO[this.bot] || SOLO.claude)); this.gaze(x * .5, y * .5, 500); }, 1300]);
        else if (k < .62) q.push([g(0, 0, 460), 30]); else { q.push([g(x, y, 360), hold(300, 800)]); if (R() < .4) q.push([g(x * .4 + hold(-.4, .4), y * .5, 420), 60]); }
        if (R() < .45) q.push(...this.blink()); if (R() < .1) q.push(...this.blink()); q.push([null, n ? hold(420, 1700) : hold(2200, 6000)]);
      }
    }
    near() { return !!this.c.closest('.pair,.twin,.team,#bar,#who,.dec'); }
    // Light from the left, the right, the big one above and the glow below, laid on through masks baked from his own 3D shape.
    wear(k) {
      const S = window.Light?.sense; if (!S || !this.bot) return; const n = performance.now(); if (!this.at || n - this.seenAt > 700) { const b = this.c.getBoundingClientRect(); this.at = [b.x + b.width / 2, b.y + b.height / 2, b.width / 2]; this.seenAt = n; this.lts ||= [...this.bd.children]; } const [x, y, w] = this.at, to = [...S(x - w * 1.3, y), ...S(x + w * 1.3, y), ...(GLOW[star?.dataset.bot] || GLOW.o).map((v) => v * .75), ...S(x, y + w * 1.6)];
      this.am ||= to; const e = env.day ? .5 : .85; for (let i = 0; i < 12; i++) this.am[i] += (to[i] - this.am[i]) * k; this.lts.forEach((el, i) => { const [r, g, b] = this.am.slice(i * 3, i * 3 + 3), m = max(r, g, b, .001), c = `rgba(${[r, g, b].map((v) => Math.round(255 * (.12 + .88 * v / m))).join()},${(min(1, m) * e).toFixed(2)})`; if (el._c !== c) el.style.backgroundColor = el._c = c; });
    }
    on() { const h = this.host ||= this.c.closest('.v,.tray,#deck,#sheet,#isleP') || root; if (h.id !== 'sheet' && window.Light?.rest && performance.now() > window.Light.rest) return false; return h === root || h.classList.contains('on'); }
    act(name, face) { const f = FILMS[name] ? name : AS[name] || 'boing', ms = FILMS[f].ms; roll(this.ac, f); this.bob(); this.do([() => this.look(face || FACES[name] || 'happy'), ms * .8], [() => { this.wide = this.tl = 0; this.lids(.06); }, 90], [() => this.lids(1), 300]); }
    dressed() { const w = WEARS.includes(this.c.dataset.wear) ? this.c.dataset.wear : 'none', k = w + this.bot + theme(); if (k === this.on_) return; const was = this.on_; this.on_ = k; this.has = w; this.mv.dataset.w = w === 'none' ? '' : w === 'glasses' ? 'low' : w === 'phones' ? 'wide' : 'tall'; const i = WEARS.indexOf(w), q = this.wr.firstChild; this.wr.style.display = i < 0 ? 'none' : 'block'; this.wr.style.translate = ''; if (i < 0) return; const f = Wear.FIT[this.bot] || Wear.FIT.o, z = this.bot === 'o' ? 1.08 : 1.32, [x, y] = w === 'glasses' ? f.face : w === 'phones' ? [0, f.ear[2]] : f.hat; q.style.backgroundImage = `url(${fitArt(this.bot, theme())})`; q.style.backgroundPosition = `${fx2(i * 100 / 7)}% 0`; q.style.transformOrigin = `${fx2(50 + x * z / EDGE * 100)}% ${fx2(50 - y * z / EDGE * 100)}%`; if (was !== 'none' && !was.startsWith(w) && this.on() && !env.calm) { q.animate([{ opacity: 0, transform: 'translate(0,-22%) rotate(-24deg)' }, { opacity: 1, transform: 'translate(0,0) rotate(5deg)', offset: .42, easing: 'ease-out' }, { transform: 'translate(0,-5%) rotate(-6deg)', offset: .62, easing: 'ease-in' }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.5,0,.9,.5)' }); this.act('boing', 'happy'); } }
    // whatever is on the head is always a little late
    bob() { if (this.has && this.has !== 'none' && !env.calm && this.wr.animate) { const F = wobble(this.has); this.wr.firstChild.animate(F.frames, { duration: F.ms, easing: 'linear', delay: 50 }); } }
    sync() { const d = this.c.dataset, b = IDS.includes(d.bot) || CREW.includes(d.bot) ? d.bot : 'o', m = d.mood || 'idle', j = m === 'work' ? d.job || 'gear' : ''; if (j !== this.job) { this.job = j; this.mv.dataset.j = j; this.q = []; const svg = j && window.JOBS?.[j]; this.prop.innerHTML = svg || ''; this.prop.className = 'prop' + (svg ? ' in' : ''); } if (b !== this.bot) { const was = this.bot; this.bot = b; if (was && d.liquid && !this.quiet && this.on()) { roll(this.ac, 'swap'); setTimeout(() => { this.mv.dataset.b = b; this.eyes(); this.do([() => this.look('happy'), 700], [() => this.look('plain'), 200]); }, 140); } else { this.mv.dataset.b = b; this.eyes(); } } if (m !== this.mood) { const first = !this.mood; this.mood = this.mv.dataset.m = m; this.look('plain'); this.do(); if (!first && this.on()) { if (m === 'done') this.act('cheer'); else if (m === 'wait') roll(this.ac, 'hop'); else if (m === 'listen') roll(this.ac, 'nod'); } }  this.dressed(); }
  }
  // The three on the home screen notice each other, and the big one.
  let nextSkit = 5000; const team = () => [...pups].filter((p) => p.c.isConnected && p.c.closest('.team') && !p.c.dataset.twin && p.on()), later = (ms, f) => setTimeout(f, ms), free = (t) => t.length > 1 && t.every((p) => p.mood === 'idle' || p.mood === 'sleep');
  const SKITS = [
    (t) => t.forEach((p, i) => later(i * 140, () => p.act('hop', 'laugh'))),
    (t) => { const [a, b, c] = t; a.do([() => { a.gaze(1, .1); a.lids(1); }, 1900]); later(260, () => b.do([() => b.gaze(-1, .1), 900])); later(1000, () => b.act('giggle')); later(1250, () => c && c.act('peekL')); },
    (t) => { t.forEach((p) => p.do([() => { p.wide = .6; p.lids(1); p.gaze((t.indexOf(p) - 1) * -.6, 1, 420 + t.indexOf(p) * 160); }, 2300])); later(420, () => play(star, pickOne(['double', 'loop', 'dance', 'fly']))); later(2300, () => t.forEach((p, i) => later(i * 90, () => p.act('boing')))); },
    (t) => { const i = Math.floor(random() * t.length); t[i].act('spin'); later(760, () => t.forEach((p, j) => j !== i && later(abs(j - i) * 160, () => p.act('spin')))); },
    (t) => { const [a, b] = t; a.act('droop'); later(1500, () => { b.gaze(-1, 0); roll(b.ac, 'peekL'); }); later(1800, () => a.act('startle', 'wide')); },
    (t) => { t.forEach((p, i) => later(i * 60, () => p.act('dance'))); later(80, () => play(star, 'dance')); },
    (t) => pickOne(t).act(pickOne(['stretch', 'melt', 'peek', 'dance', 'float', 'doze', 'corkscrew', 'magnet', 'inhale'])),
    // one nods off, a neighbor leans in to look, and jumps when it wakes
    (t) => { const [a, b] = t; a.act('doze'); later(1300, () => { b.do([() => { b.gaze(-1, .2); b.lids(1); }, 1000]); }); later(2380, () => b.act('hop', 'wide')); },
    // they pass a floating feeling along the row, and the big one catches it
    (t) => { t.forEach((p, i) => later(i * 420, () => p.act('float'))); later(t.length * 420 + 300, () => play(star, 'inhale')); },
    // they swing together, but never quite in time
    (t) => t.forEach((p, i) => later(i * 230, () => p.act('pendulum')))
  ]; let lastSkit;
  const skits = (dt) => { nextSkit -= dt; if (nextSkit > 0) return; nextSkit = 5200 + random() * 5200; if (env.calm || flying || env.now - env.touch < 2.5) return; const t = team(); if (!free(t)) return; const f = pickOne(SKITS.filter((x) => x !== lastSkit)); (lastSkit = f)(t); };
  /* ---------- sun and moon ----------
     Two characters who live side by side. Each has its own eyes, moods and work, and every few seconds one of them does something about the other. */
  let nextSky = 2600, lastSky; const sky = (dt) => {
    nextSky -= dt; if (nextSky > 0) return; nextSky = 3400 + random() * 4200; if (env.calm || flying || trade) return;
    const all = [...document.querySelectorAll('[data-pair]')].map((el) => { const a = el.querySelector('[data-bot=grok]'), b = el.querySelector('[data-bot=moon]'), at = (c) => c && (pupOf.get(c) || (c === star && live ? { hero: rig(c), c, mood: c.dataset.mood || 'idle', on: () => true } : null)); return { el, s: at(a), m: at(b) }; }).filter((x) => x.s && x.m && x.m.on() && x.s.on() && !x.s.held && !x.m.held); if (!all.length) return;
    const { el, s, m } = pickOne(all), big = s.hero || m.hero ? 1 : 0, look = (p, x, y, ms = 1300) => p.hero ? (p.hero.g = [x, y], p.hero.gt = ms / 1000) : p.do([() => { p.rest(); p.gaze(x, y, 420); }, ms], ...p.blink()), act = (p, n, f) => p.hero ? p.hero.play({ boing: 'boing', hop: 'hop', giggle: 'giggle', tilt: 'tiltHead' }[n] || n) : p.act(n, f), up = (p) => p.mood === 'idle' || p.mood === 'done', w = el.querySelector('.orbit'), sleepy = (p) => p.mood === 'sleep';
    const PLAY = {
      glance: () => { look(s, 1, .15); later(420, () => look(m, -1, -.1)); },                                            // they catch each other's eye
      boop: () => { look(m, -1, 0, 500); later(300, () => roll(w, 'boop')); later(560, () => act(s, 'giggle', 'laugh')); later(700, () => act(m, 'boing')); }, // the moon leans in and taps the sun
      orbit: () => { if (!w || sleepy(s)) return; const F = big ? 'orbitBig' : 'orbit', ms = FILMS[F].ms; roll(w, F); look(s, 1, .3, ms * .25); later(ms * .27, () => { w.style.zIndex = 0; look(s, 0, 1, ms * .2); }); later(ms * .52, () => look(s, -1, 0, ms * .25)); later(ms * .73, () => { w.style.zIndex = ''; look(s, 0, -.8, ms * .2); }); later(ms, () => act(s, 'boing')); }, // once round, behind him and back
      eclipse: () => { if (!w || big) return; roll(w, 'eclipse'); later(620, () => { look(m, 0, 0, 900); }); later(1900, () => { act(s, 'hop', 'laugh'); act(m, 'giggle', 'laugh'); }); },   // peekaboo
      warm: () => { act(s, 'boing', 'happy'); later(240, () => act(m, 'tilt', 'happy')); },                               // the sun beams, the moon basks
      hush: () => { if (sleepy(s) !== sleepy(m)) { const a = sleepy(s) ? m : s; look(a, a === m ? -1 : 1, -.3, 1700); } }  // one sleeps, the other checks on it
    }, can = sleepy(s) || sleepy(m) ? ['hush', 'glance'] : up(s) && up(m) ? ['glance', 'boop', 'orbit', 'eclipse', 'warm', 'orbit'] : ['glance']; const k = pickOne(can.filter((x) => x !== lastSky || can.length < 3)); PLAY[lastSky = k]();
  };
  let lastPup = 0; const flip = () => { const n = performance.now(), dt = min(200, n - lastPup); lastPup = n; if (document.hidden) return; for (const p of pups) { if (!p.c.isConnected) { pups.delete(p); continue; } if (!p.on()) continue; p.left -= dt; if (p.left <= 0) p.next(); } if (n - lastSk > 250) { skits(n - lastSk); sky(n - lastSk); lastSk = n; } if (n - lastWear > 110) { lastWear = n; if (!env.calm || !worn) for (const p of team()) { p.wear(.3); worn = true; } } }; let lastWear = 0, worn = false; let lastSk = 0;

  /* ---------- the star: one live 3D character, drawn straight onto the screen ---------- */
  const rigs = new WeakMap(), rig = (c) => { let r = rigs.get(c); if (!r) { const b = ALL.includes(c.dataset.bot) ? c.dataset.bot : 'o'; rigs.set(c, r = new Rig(b)); r.t = REST.t; r.spin = REST.spin; r.next = 4; r.gt = .8; c._bot = b; } return r; };
  const follow = (c, r) => { const b = c.dataset.bot, m = c.dataset.mood || 'idle'; if (c._bot !== b) { if (r.bot !== b || r.to) { if ((full || crewP) && c.dataset.liquid) r.morph(b); else { r.bot = b; r.to = null; r.m = 0; r.sp.ring.v = b === 'o' ? 1 : 0; r.play('arrive'); } } c._bot = b; } if (m !== r.mood) r.setMood(m); };
  let boxAt = null, boxSeen = 0; const bask = (dt, now) => {
    const S = window.Light?.sense; if (!S || !star) return; if (!boxAt || now - boxSeen > 600) { const b = star.getBoundingClientRect(); boxAt = [b.x + b.width / 2, b.y + b.height / 2, b.width / 2]; boxSeen = now; env.home = !!star.closest('.stage'); } const [x, y, w] = boxAt, to = [...S(x - w, y + w * .1), ...S(x + w, y + w * .1), ...S(x, y - w), ...S(x, y + w * 1.05)], k = 1 - exp(-dt * 5); for (let i = 0; i < 12; i++) env.am[i] += (to[i] - env.am[i]) * k;
    const t = env.home ? team() : [], e = 1 - exp(-dt * 6), on = !root.classList.contains('boot') && !trade?.many; for (let i = 0; i < 3; i++) { const g = on && t[i] ? GLOW[t[i].bot] : null; for (let j = 0; j < 3; j++) env.mt[i * 3 + j] += ((g ? g[j] : 0) - env.mt[i * 3 + j]) * e; }
  };
  let gl, cv, star = null, starHost = null, lean = null, full = null, job = null, last = 0, live = false, N = 0, lost = false;
  // The crew's shader is only made when one of them is about to be seen up close.
  let crewP = null, crewBad = false, openAt = 0; const theirs = (b) => CREW.includes(b), warm = () => { if (gl && !lost && !crewP && !crewBad && !job && booted) job = { kind: 'crew', ...make(CAST()) }; };
  const make = (src) => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [gl.FRAGMENT_SHADER, src]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); } gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); return { p, at: performance.now(), ext: gl.getExtension('KHR_parallel_shader_compile') }; };
  const done = (j) => { if (j.ext ? !gl.getProgramParameter(j.p, j.ext.COMPLETION_STATUS_KHR) : performance.now() - j.at < 40) return null; if (!gl.getProgramParameter(j.p, gl.LINK_STATUS)) { console.warn('character shader', gl.getProgramInfoLog(j.p)); return false; } const U = {}; for (let i = 0, n = gl.getProgramParameter(j.p, gl.ACTIVE_UNIFORMS); i < n; i++) { const q = gl.getActiveUniform(j.p, i).name; U[q.replace('[0]', '')] = gl.getUniformLocation(j.p, q); } return { p: j.p, U }; };
  // O alone needs a fraction of the full shader, so he is ready almost at once. The rest is prepared quietly after he has landed.
  const LEAN = FRAG.replace(/ if\(id<1\.5\)\{float up[\s\S]*?return d;\}\nvec3 loc/, 'return 9.;}\nvec3 loc').replace(/float d=m<=0\.\?[\s\S]*?w=4\.\*m\*\(1\.-m\);\n[\s\S]*? return d;\}/, 'return shp(0.,p);}');
  const build = () => { lean = full = crewP = null; live = false; gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.clearColor(0, 0, 0, 0); tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); fb = gl.createFramebuffer(); if (!N) N = 540; canvasFor(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); post = null; const pp = make(SMOOTH); post = { p: pp.p }; job = { kind: 'lean', ...make(LEAN) }; };
  const SMOOTH = `precision highp float;uniform sampler2D s;uniform vec2 d,m;float lu(vec4 c){return dot(c.rgb,vec3(.3,.59,.11))+c.a*.6;}
void main(){vec2 u=gl_FragCoord.xy/m;vec4 M=texture2D(s,u);float a=lu(texture2D(s,u+vec2(-d.x,d.y))),b=lu(texture2D(s,u+d)),c=lu(texture2D(s,u-d)),e=lu(texture2D(s,u+vec2(d.x,-d.y))),l=lu(M),lo=min(l,min(min(a,b),min(c,e))),hi=max(l,max(max(a,b),max(c,e)));
if(hi-lo<.035){gl_FragColor=M;return;}vec2 g=vec2(-((a+b)-(c+e)),(a+c)-(b+e));float q=max((a+b+c+e)*.03,.008),i=1./(min(abs(g.x),abs(g.y))+q);g=clamp(g*i,-8.,8.)*d;
vec4 A=.5*(texture2D(s,u+g*(1./3.-.5))+texture2D(s,u+g*(2./3.-.5))),B=A*.5+.25*(texture2D(s,u-g*.5)+texture2D(s,u+g*.5));float lb=lu(B);gl_FragColor=(lb<lo||lb>hi)?A:B;}`;
  let post = null, tex, fb, M = 0; const canvasFor = () => { gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); };
  // Whatever the big one wears is drawn with him, by the same light, and rides on him with a weight of its own.
  const ZOOM = Wear.ZOOM, dressed = (c) => (c.dataset.wear || 'none') !== 'none' && !!c.closest('.heroBox'), ride = (r, dt) => { const w = dressed(star) ? star.dataset.wear : 'none', q = r.ride ||= new Wear.Ride(); q.gx = r.sp.ex.v; q.gy = r.sp.ey.v; if (w !== 'none') r.fit = [...Wear.stance(r.to || r.bot, w), 1]; else if (r.fit) r.fit = [r.fit[0], r.fit[1], 0]; q.set(w, r.bot, !!r.to || !!trade || w === 'none'); const hit = q.step(dt, r, env.level, env.now); if (hit) { r.sp.sq.s += min(9, hit * 3.2); r.blink = min(r.blink, 0); if (hit > 1.6) r.play('boing', false); } return q; };
  const solo = (on) => { if (live === on || !star) return; live = on; cv.style.opacity = on ? 1 : 0; star.style.opacity = on ? 0 : 1; };
  let flying = null, rested = 0, falling = null, hushed = false;
  const shine = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(post.p); if (!post.U) post.U = ['s', 'd', 'm'].map((k) => gl.getUniformLocation(post.p, k)); gl.viewport(0, 0, M, M); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform1i(post.U[0], 0); gl.uniform2f(post.U[1], 1 / N, 1 / N); gl.uniform2f(post.U[2], M, M); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  function tick(now) {
    requestAnimationFrame(tick); const raw = (now - last) / 1000, dt = min(.05, raw || .016); last = now; env.now = now / 1000; if (!gl || lost) return;
    if (job && !(job.kind === 'full' && flying)) { const r = done(job); if (r !== null) { if (r) { if (job.kind === 'lean') lean = r; else if (job.kind === 'crew') crewP = r; else full = r; gl.useProgram(r.p); gl.viewport(0, 0, 1, 1); rig0().uniforms(gl, r.U, [0, 0, 1, 1], false); if (r.U.zm) gl.uniform1f(r.U.zm, 1); gl.drawArrays(gl.TRIANGLES, 0, 3); } else if (job.kind === 'crew') crewBad = true; job = null; return; } if (job.kind !== 'crew') return; }
    if (!full && !job && booted && !flying && now - rested > 1500) { job = { kind: 'full', ...make(FRAG) }; return; }
    if (full && !crewP && !crewBad && !job && !flying && now - rested > 7000 && env.now - env.touch > 3 && gl.getExtension('KHR_parallel_shader_compile')) warm(); // made quietly while nobody is touching anything
    if (!star || flying || hushed || document.hidden || !(starHost ||= star.closest('.v,#gate,#sheet')).matches('.on,#gate')) { if (trade && star) endTrade(); return; }
    if (!tv && !job && gl && (full || (lean && window.Portal?.on && now > 1500))) prepare(); else if (tj) ready(); if (!trade && !held && starHost.id !== 'sheet' && window.Light?.rest && now > window.Light.rest) return; const r = rig(star); r.duo = !!star.closest('[data-lead]'); if (held && !stepBy) return; if (!trade) follow(star, r); const wears = dressed(star) || (r.ride && r.ride.on !== 'none' && !!crewP), cr = theirs(r.bot) || theirs(r.to) || wears, P = cr ? crewP : full || (r.bot === 'o' && !r.to ? lean : null); if (cr && !crewP && now - openAt > 720) warm(); if (!P) return solo(false);
    if (!held) pace(raw, now); const dt2 = held ? stepBy : dt; stepBy = 0; bask(dt2, now); if (trade && carry(r, dt2)) return;
    r.step(env.calm ? dt2 * .25 : dt2); const zm = P === crewP ? ZOOM : 1; if (P === crewP) ride(r, env.calm ? dt2 * .5 : dt2); if (cv._z !== zm) { cv._z = zm; cv.style.transform = zm === 1 ? '' : `scale(${zm})`; size(); } gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.useProgram(P.p); gl.viewport(0, 0, N, N); gl.clear(gl.COLOR_BUFFER_BIT); r.uniforms(gl, P.U, [0, 0, N, N], false); if (P === crewP) { gl.uniform1f(P.U.zm, zm); gl.uniform1f(P.U.px, 2.24 * zm / N); r.ride.uniforms(gl, P.U); } gl.drawArrays(gl.TRIANGLES, 0, 3);
    shine(); solo(true); if (falling) { const d = falling; falling = null; requestAnimationFrame(() => d.remove()); }
  }
  /* ---------- the trade: one of the small ones and the big one change places ---------- */
  // Its own canvas, laid over the big one and the row beneath, in the same measurements as his, so the hand over is to the pixel.
  let tv = null, tg = null, tj = null, tp_ = null, trade = null, held = false, stepBy = 0, away = false; const UNIT = 2.626;
  function prepare() {
    tv = document.createElement('canvas'); tv.className = 'tradeCv'; tv.dataset.own = 1; tv.setAttribute('aria-hidden', 'true'); tv.width = tv.height = 2; tg = tv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false }); if (!tg) return; const g = tg;
    const setup = () => { tp_ = null; g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.clearColor(0, 0, 0, 0); const p = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [g.FRAGMENT_SHADER, TRADE]]) { const h = g.createShader(k); g.shaderSource(h, s); g.compileShader(h); g.attachShader(p, h); } g.bindAttribLocation(p, 0, 'a'); g.linkProgram(p); tj = { p, at: performance.now(), ext: g.getExtension('KHR_parallel_shader_compile') }; };
    tv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); tp_ = null; endTrade(); }); tv.addEventListener('webglcontextrestored', setup); setup();
  }
  function ready() { const g = tg, j = tj; if (g.isContextLost()) return; if (j.ext ? !g.getProgramParameter(j.p, j.ext.COMPLETION_STATUS_KHR) : performance.now() - j.at < 60) return; tj = null; if (!g.getProgramParameter(j.p, g.LINK_STATUS)) { console.warn('trade shader', g.getProgramInfoLog(j.p)); return; } const U = {}; for (let i = 0, n = g.getProgramParameter(j.p, g.ACTIVE_UNIFORMS); i < n; i++) { const q = g.getActiveUniform(j.p, i).name; U[q.replace('[0]', '')] = g.getUniformLocation(j.p, q); } g.useProgram(j.p); rig0().uniforms(g, U, [0, 0, 1, 1], false); g.viewport(0, 0, 1, 1); g.drawArrays(g.TRIANGLES, 0, 3); tp_ = U; }
  const bez = (P, u) => { const v = 1 - u; return [0, 1].map((i) => v * v * v * P[0][i] + 3 * v * v * u * P[1][i] + 3 * v * u * u * P[2][i] + u * u * u * P[3][i]); }, cl = (x) => min(1, max(0, x));
  // Everything is measured from the middle of his box, in the units he is drawn in, whatever way the box is drifting at that moment.
  class Trade {
    // They move through the room, not across it: `Z` says how near one is, from -1 far behind him to 1 right at the glass.
    constructor(r, list, many) {
      const box = star.closest('.heroBox'), pull = star.closest('.pull'), b = box.getBoundingClientRect(), m = new DOMMatrix(getComputedStyle(box).transform); Object.assign(this, { r, many, box, s: 0, rate: 1, W: box.offsetWidth, C: [b.x + b.width / 2 - m.e, b.y + b.height / 2 - m.f] });
      this.T = list.map((x) => ({ ...x, size: x.p.c.offsetWidth / this.W * (x.id === 'o' ? 1.08 : 1.32), done: false })); const low = max(...this.T.map((x) => { const q = x.p.c.getBoundingClientRect(); return q.bottom; })), st = box.parentElement.getBoundingClientRect(), wide = min(st.width, 560);
      this.fit = [-wide / 2, -this.W * .62, wide, this.W * .62 + low - this.C[1] + 26]; const d = min(2, devicePixelRatio || 1) * [.62, .8, 1, 1][level]; this.q = d; Object.assign(tv.style, { left: this.W / 2 + this.fit[0] + 'px', top: this.W / 2 + this.fit[1] + 'px', width: this.fit[2] + 'px', height: this.fit[3] + 'px' }); tv.width = Math.round(this.fit[2] * d); tv.height = Math.round(this.fit[3] * d);
      if (tv.parentNode !== pull) pull.append(tv); box.classList.add('trading'); this.safe = setTimeout(() => { this.s = 99; }, 3200);
      for (const x of this.T) { x.p.pl.getAnimations?.().forEach((a) => a.cancel()); x.at = this.spot(x.p); if (x.way > 0) x.p.pl.style.opacity = 0; }
    }
    spot(p) { const q = p.mv.getBoundingClientRect(), m = new DOMMatrix(getComputedStyle(this.box).transform), x = q.x + q.width / 2 - this.C[0] - m.e, y = q.y + q.height / 2 - this.C[1] - m.f, l = m.a * m.d - m.b * m.c || 1; return [(m.d * x - m.c * y) / l * UNIT / this.W, -(m.a * y - m.b * x) / l * UNIT / this.W]; }
    // where one of them is at a given moment, how far along, and how big
    path(x, s) { const u = cl((s - x.t0) / (x.t1 - x.t0)), e = x.way < 0 ? u * u * (1.9 - .9 * u) : u * (.55 + .45 * u); return [...bez(x.P(), e), u, x.Z ? x.Z(u) : 0]; }
    pose(o, r) {
      const s = this.s, inn = this.T[0], [dx, dy] = inn.at, l = Math.hypot(dx, dy) || 1, k = 1 - sm(HIT - .02, HIT + .1, s); // he sees it coming, braces, and shuts his eyes
      o.ex = dx / l * k; o.ey = max(-1, dy / l * 1.1) * k; o.yaw += dx * .22 * k; o.pitch += .16 * k; o.wide += .9 * bell(s / HIT); o.sq += .26 * sm(.10, HIT, s) * k; r.m = sm(HIT + .02, HIT + .36, s); o.lid = s < HIT + .22 ? 1 - sm(HIT - .07, HIT, s) : sm(HIT + .30, HIT + .40, s); o.lidR = 1; o.glow += .9 * bell((s - HIT) / .5); o.drops = 0; o.spin += 8 * bell(s / .9);
      if (!this.hit && s >= HIT) { this.hit = true; const p = r.sp, f = env.calm ? 0 : 1; p.y.s += 3.4 * f; p.x.s -= Math.sign(this.side) * 1.9 * f; p.sq.s -= 9 * f; p.roll.s += this.side * 3 * f; window.Light?.ripple(this.C[0], this.C[1] + this.W * .1, r.to, .55); }
    }
    ring(r) { r.ringTo = r.bot === 'o' ? 1 - sm(.02, HIT - .06, this.s) : r.to === 'o' ? sm(HIT + .26, HIT + .42, this.s) : 0; }
    frame(U, r) {
      const g = tg, s = this.s, ta = new Float32Array(12), tb = new Float32Array(12), tc = new Float32Array(9), bd = new Float32Array(16), tz = new Float32Array(3), bz = new Float32Array(4); let nb = 0;
      this.T.forEach((x, i) => {
        tb.set([0, 1, 1, 1], i * 4); tc.set([IDS.indexOf(x.id), .001, 0], i * 3); if (x.done || (x.way > 0 && s < x.t0)) return; if (x.way > 0) x.at = this.spot(x.p); const a = this.path(x, s), b = this.path(x, s - .012), u = a[2], vx = (a[0] - b[0]) / .012, vy = (a[1] - b[1]) / .012, v = Math.hypot(vx, vy);
        let size = x.size, round, lid, melt, g_ = 0; const near = (z) => 1 / (1 - z * .46), st = 1 + min(this.many ? .26 : .62, v * (this.many ? .05 : .085)) * (x.way < 0 ? sm(0, .12, u) : 1 - sm(.93, 1, u) * .5);
        if (x.way < 0) { const gone = sm(x.t1, x.t1 + .16, s); if (gone >= 1) { x.done = true; return; } size *= (1 + .18 * bell(u)) * (1 - gone * .7); round = sm(.04, .34, u) * .9; lid = 1 - sm(.80, 1, u); melt = .30 * sm(.5, 1, u); if (x.id === 'o') g_ = 1 - sm(0, .3, u); }
        else { size *= mix(.62, 1, sm(0, .55, u)); round = 1 - sm(.55, .92, u); lid = sm(.42, .62, u); melt = (this.many ? .03 : .36) * (1 - sm(.34, .62, u)) + .001; if (x.id === 'o') g_ = sm(.80, 1, u); }
        const d = v > .05 ? [vx / v, vy / v] : [0, 1]; size *= near(a[3]); tz[i] = a[3] * .85; ta.set([a[0], a[1], size, round], i * 4); tb.set([d[0], d[1], st, lid], i * 4); tc.set([IDS.indexOf(x.id), melt, g_], i * 3);
        for (const [lag, rad] of this.many ? [] : [[.05, .26], [.085, .16]]) { if (nb > 3) break; const q = this.path(x, s - lag), on = sm(.10, .3, q[2]) * (x.way > 0 ? 1 - sm(.80, .97, u) : 1 - sm(x.t1 + .02, x.t1 + .12, s)); if (on > .02) bd.set([q[0], q[1], size * rad * on, i], nb * 4); bz[nb] = q[3] * .85; nb++; }
      });
      const k = this.q, w = this.W * k, X = -this.fit[0] * k - w / 2, Y = tv.height - (-this.fit[1] * k + w / 2); g.viewport(0, 0, tv.width, tv.height); g.clear(g.COLOR_BUFFER_BIT); r.uniforms(g, U, [X, Y, w, w], false);
      g.uniform4fv(U.ta, ta); g.uniform4fv(U.tb, tb); g.uniform4fv(U.bd, bd); g.uniform3fv(U.tz, tz); g.uniform4fv(U.bz, bz); g.uniform3fv(U.tc, tc); const e = this.many ? null : this.entry; g.uniform4f(U.hitp, e ? r.sp.x.v + e[0] : 0, e ? r.sp.y.v + e[1] : 0, this.many ? 0 : 2.5 * sm(HIT - .03, HIT + .34, s), 0); g.drawArrays(g.TRIANGLES, 0, 3);
    }
  }
  const HIT = .34, mix = (a, b, k) => a + (b - a) * k;
  function carry(r, dt) {
    const T = trade; if (!tp_ || tg.isContextLost()) { endTrade(); return false; } if (!T.many && star.dataset.bot !== T.B) T.rate = 2.4; T.s += dt * T.rate; r.step(dt);
    for (const x of T.T) if (x.way > 0 && !x.done && T.s >= x.t1) { x.done = true; arrive(x.p); }
    if (T.s >= T.end && T.T.every((x) => x.done)) { endTrade(); return false; }
    T.frame(tp_, r); if (!away) { away = true; tv.style.opacity = 1; cv.style.opacity = 0; star.style.opacity = 0; } return true;
  }
  const arrive = (p) => { p.quiet = false; p.pl.style.opacity = ''; if (!p.c.isConnected) return; p.act('boing', 'happy'); const b = p.c.getBoundingClientRect(); window.Light?.ripple(b.x + b.width / 2, b.y + b.height / 2, p.bot, .4); };
  function endTrade(only) {
    const T = trade; if (!T || (only && only !== T)) return; trade = null; clearTimeout(T.safe); const r = T.r; r.tr = null; for (const x of T.T) if (x.way > 0 && !x.done) { x.done = true; arrive(x.p); } for (const x of T.T) { x.p.quiet = false; x.p.pl.style.opacity = ''; }
    if (!T.many) { r.bot = T.B; r.to = null; r.m = 0; r.ringTo = T.B === 'o' ? 1 : 0; const me = T.B; setTimeout(() => { if (r.mood === 'idle' && r.bot === me && !r.to && !r.tr && !r.clips.length) r.play(INTRO[me]); }, 700); }
    away = false; if (tv) tv.style.opacity = 0; T.box.classList.remove('trading'); rise(T.box); if (cv && live && gl && !lost) { cv.style.opacity = 1; star.style.opacity = 0; } else if (star) { solo(false); star.style.opacity = live ? 0 : 1; }
  }
  const rise = (box) => { const w = box.querySelector('.orbit'); if (w) roll(w, 'rise', { fill: 'backwards' }); };
  // Called just before the row changes hands, while everyone is still where they were.
  function swapFor(c) {
    const B = c.dataset.bot; if (trade || !tp_ || !full || !live || !cv || lost || flying || env.calm || !c.dataset.liquid || !c.closest('.stage')) return; const r = rig(c), A = r.bot; if (A === B || r.to) return; const t = team(), slot = (b) => b === 'moon' ? 'grok' : b, from = t.find((p) => p.bot === slot(B)), to = t.find((p) => p.c.dataset.bot === slot(A)); if (!from || !to) return;
    t.forEach((p) => { p.quiet = true; }); const T = trade = new Trade(r, [{ p: from, id: B, way: -1, t0: .03, t1: HIT, Z: (u) => .95 * Math.pow(bell(Math.min(1, u * .86)), .9) }, { p: to, id: A, way: 1, t0: HIT - .02, t1: HIT + .54, Z: (u) => -.95 * bell(u / .62) + .72 * bell((u - .50) / .5) }]), [i, o] = T.T; T.A = A; T.B = B; T.end = HIT + .54; i.at = [...i.at]; const side = T.side = abs(i.at[0]) > .15 ? Math.sign(i.at[0]) : random() < .5 ? 1 : -1; T.entry = [side * .60, -.50];
    i.P = () => { const p = r.sp, h = [p.x.v + side * .24, p.y.v - .30]; return [i.at, [i.at[0] + side * .34, i.at[1] + .55], [side * 1.02, -.62], h]; }; const same = from === to; o.P = () => { const p = r.sp, d = o.at; return [[p.x.v - side * .12, p.y.v - .10], [p.x.v - side * (same ? 2.1 : 1.15), p.y.v + (same ? .10 : -.10)], same ? [d[0] - side * 1.5, d[1] + .62] : [d[0] - side * .52, d[1] + 1.05], d]; };
    r.clips = []; r.to = B; r.m = 0; r.tr = T; c._bot = B; from.pl.style.opacity = 0; const was = t.find((p) => p.bot === 'o'), now = t.find((p) => p.c.dataset.bot === 'o'); // when O was sitting in the row, he hops along to the free place
    if (was && now && was !== now && A !== 'o' && B !== 'o') { const a = was.c.getBoundingClientRect(), b = now.c.getBoundingClientRect(), dx = a.x - b.x, F = film(30, 560, (k) => { const e = sm(0, 1, k); return `translate(${fx2(dx * (1 - e))}px,${fx2(-46 * bell(k))}px) rotate(${fx2(Math.sign(-dx) * 20 * sin(k * PI * 2) * (1 - k))}deg)`; }); from.pl.style.opacity = ''; now.pl.animate(F.frames, { duration: F.ms, delay: 170, easing: 'linear', fill: 'backwards' }); setTimeout(() => now.act('boing'), 700); }
  }
  // Home from the front door: the three melt out of him and drop into their places.
  function pour(c) { if (!tp_ || trade || flying || env.calm || lost || !cv || star !== c || !c.closest('.stage')) return false; const t = team(); if (t.length !== 3) return false; const r = rig(c), T = trade = new Trade(r, t.map((p, i) => ({ p, id: p.bot, way: 1, t0: .03 + [0, .10, .05][i], t1: .66 + [0, .10, .05][i], Z: i === 1 ? (u) => -.9 * bell(u / .44) + .95 * bell((u - .30) / .70) : (u) => -.9 * bell(u / .56) + .80 * bell((u - .40) / .60) })), true); r.tr = T; T.end = .80;
    // Two swing out from behind him, one on each side, and one comes over the front. All three pass close to the glass and settle back into the row.
    T.T.forEach((x, i) => { const k = [-1, 0, 1][i]; x.P = () => { const p = r.sp, d = x.at; return k ? [[p.x.v + k * .05, p.y.v], [p.x.v + k * 1.55, p.y.v + .62], [d[0] + k * .30, d[1] + 1.10], d] : [[p.x.v, p.y.v - .05], [p.x.v + .02, p.y.v - 1.15], [d[0], d[1] + .30], d]; }; }); return true; }
  const STEPS = [340, 430, 540, 640]; let level = 2, seen = [], wait = 0, tried = false;
  const pace = (raw, now) => { if (raw > .15 || now < wait) { seen.length = 0; return; } seen.push(raw); if (seen.length < 50) return; const a = seen.sort((x, y) => x - y), mid = a[25], high = a[44]; seen = []; wait = now + 1200; const to = high < .0185 ? level + 1 : mid > .0205 && !tried ? level - 1 : level; if (to > 3 || to < 0 || to === level) return; if (to > level) { if (climbed > 1) return; climbed++; } else if (level === 1) tried = true; level = to; size(); }; let climbed = 0;
  let r0; const rig0 = () => r0 ||= new Rig('o');
  const size = () => { if (!star || !cv) return; star._px = star.offsetWidth || 260; const d = min(3, devicePixelRatio || 1), z = cv._z || 1, n = Math.round(min(STEPS[level] * (z > 1 ? 1.2 : 1), star._px * d * z)), m = Math.round(min(z > 1 ? 1000 : 820, star._px * d * z)); if (n !== N) { N = n; canvasFor(); } if (m !== M) { M = m; cv.width = cv.height = m; } };
  // Called after every screen update: hands new puppets their face before the frame is shown, and moves the live character to whichever big spot is open.
  function scan() {
    if (star?.isConnected) { if (star.dataset.bot !== (rigs.get(star)?.bot || star.dataset.bot)) swapFor(star); } let best = null; for (const c of root.querySelectorAll('[data-bot]')) { if (c.dataset.toy) { const h = c.closest('.v,#sheet'); if (!h || h.classList.contains('on')) best = c; still(c); } else { let p = pupOf.get(c); if (!p) { pupOf.set(c, p = new Pup(c)); pups.add(p); } p.sync(); } }
    if (best && best !== star) { openAt = performance.now(); if (trade) endTrade(); if (star) star.style.opacity = 1; star = best; starHost = null; live = false; if (cv) { cv.style.opacity = 0; star.after(cv); size(); } }
  }
  const still = (c) => { const n = CREW.indexOf(c.dataset.bot), w = dressed(c) ? c.dataset.wear : '', k = c.dataset.bot + '-' + theme() + w; if (c._still === k) return; const s = sheet(n < 0 ? c.dataset.bot + '-' + theme() : 'crew-' + theme()), v = w ? sheet(`fit-${c.dataset.bot}-${theme()}`) : null, not = !s.ok ? s : v && !v.ok ? v : null; if (not) { not.wait.then(() => not.ok && still(c)); return; } c._still = k; c.width = c.height = 640; const x = c.getContext('2d'); if (n < 0) x.drawImage(s.im, 0, 0); else { const h = s.im.height, z = 640 * .864; x.imageSmoothingQuality = 'high'; x.drawImage(s.im, n * h, 0, h, h, (640 - z) / 2, (640 - z) / 2, z, z); } if (v) { const f = 384, z = 640 * Wear.FZ * (c.dataset.bot === 'o' ? .926 : .864); x.drawImage(v.im, WEARS.indexOf(w) * f, 0, f, f, (640 - z) / 2, (640 - z) / 2, z, z); } };
  const fitArt = (b, t) => (window.ART || {})[`fit-${b}-${t}`] || `fit-${b}-${t}.webp`;
  // The entrance. O curves in from far away, sweeps past close, and drops into place. The compositor flies a still of him, and the live one takes over in the same pose as he lands.
  const FLY = film(84, 2100, (k, s) => { const e = sm(0, .7, k), R = (1 - e) ** 1.1, a = -.9 + 4.4 * e, u = max(0, s - 1.36), q = u ? .2 * cos(u * 15) * exp(-u * 5.2) : 0, x = 50 * R * cos(a), y = -30 * R * sin(a) - 7 * bell((k - .4) / .3); return `translate(${fx2(x)}vw,${fx2(y + q * 9)}vh) rotate(${fx2(-400 * (1 - sm(0, .74, k)))}deg) scale(${fx2((.05 + .95 * e ** 1.7 + .34 * bell((k - .42) / .27)) * (1 + q))},${fx2((.05 + .95 * e ** 1.7 + .34 * bell((k - .42) / .27)) * (1 - q))})`; });
  FLY.frames[84] = { transform: 'none' };
  // The liquid entrance. A drop of silver swoops in on a real curve, stretched along the way it is travelling, with beads trailing behind. The compositor flies it; the live character takes over at the moment of impact, still carrying the speed.
  const swoop = (w, h, late = 0, ms = 1180, n = 72) => {
    const P = [[-.8 * w, -.16 * h], [-.3 * w, .62 * h], [1.02 * w, -.5 * h], [0, 0]], at = (u) => { const v = 1 - u; return [0, 1].map((i) => v * v * v * P[0][i] + 3 * v * v * u * P[1][i] + 3 * v * u * u * P[2][i] + u * u * u * P[3][i]); };
    const U = (k) => .62 * k + .38 * k * k; let turn = 0, was = null; const frames = [];
    for (let i = 0; i <= n; i++) {
      const k = max(0, i / n - late) / (1 - late), u = U(k), a = at(max(0, u - .004)), b = at(min(1, u + .004)), p = at(u), v = Math.hypot(b[0] - a[0], b[1] - a[1]) / (min(1, u + .004) - max(0, u - .004)) * (.62 + .76 * k) / ms * 1000; let g = Math.atan2(b[1] - a[1], b[0] - a[0]); if (was !== null) { while (g - was > PI) g -= 2 * PI; while (g - was < -PI) g += 2 * PI; } was = g; turn = g;
      const st = 1 + min(.5, v / 5200), sc = (.16 + .84 * sm(0, .55, k)) * (1 + .3 * bell((k - .3) / .5)) * (1 - .1 * sm(.7, 1, k)); frames.push([p[0], p[1], turn, sc, st, k]);
    }
    return { ms, frames };
  };
  const BEADS = [[.055, .17], [.1, .12], [.15, .085], [.21, .06]];
  // One still of the drop, drawn by the same shader, so it is the same metal as he is.
  const blob = (P) => { const r = new Rig('o'), out = document.createElement('canvas'), set = {}; out.width = out.height = M || 540; r.sp.ring.v = 0; r.sp.drops.v = .6; r.t = 3; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.useProgram(P.p); gl.viewport(0, 0, N, N); gl.clear(gl.COLOR_BUFFER_BIT); r.uniforms(gl, P.U, [0, 0, N, N], false); gl.uniform2f(P.U.gaze, 60, 0); gl.uniform1f(P.U.scl, .82); gl.uniform1f(P.U.fx, 1.6); gl.uniform1f(P.U.drops, .3); gl.uniform2f(P.U.pos, .14, 0); gl.uniform3fv(P.U.drop, [-.5, .1, 0, -.5, -.1, 0, -.66, 0, 0, -.8, 0, 0]); gl.drawArrays(gl.TRIANGLES, 0, 3); shine(); out.getContext('2d').drawImage(cv, 0, 0, out.width, out.height); return out; };
  // The front door hands him over: a still of his body with no ring and closed eyes, exactly the size of the ring of light, that it can carry back into place.
  async function pod(c) {
    for (let i = 0; i < 60 && !(full || lean); i++) await new Promise((r) => setTimeout(r, 40)); const P = full || lean; if (!P || lost || !cv || env.calm || flying || !c) return null; if (star !== c) scan(); if (star !== c) return null;
    const box = c.closest('.heroBox'); flying = true; booted = true; box.classList.remove('alive'); box.style.visibility = ''; still(c); solo(false); size(); c.style.opacity = 0; cv.style.opacity = 0;
    const r = new Rig('o'), out = document.createElement('canvas'); r.t = 3; r.sp.ring.v = 0; r.sp.lidL.v = r.sp.lidR.v = 0; out.width = out.height = M; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.useProgram(P.p); gl.viewport(0, 0, N, N); gl.clear(gl.COLOR_BUFFER_BIT); r.uniforms(gl, P.U, [0, 0, N, N], false); gl.uniform2f(P.U.gaze, 60, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); shine(); const x = out.getContext('2d', { willReadFrequently: true }); x.drawImage(cv, 0, 0);
    const row = x.getImageData(0, M >> 1, M, 1).data; let n = 0; for (let i = 3; i < row.length; i += 4) if (row[i] > 128) n++; const frac = n > M * .2 ? n / M / 2 : .3, b = box.getBoundingClientRect(), R = b.width * frac, X = b.x + b.width / 2, Y = b.y + b.height / 2;
    return { still: out, frac: frac * .985, at: () => ({ x: X, y: Y, r: R }),
      // He is alive again in exactly the shape the metal had at that instant, squash, speed and all.
      wake: (v = 0, w = 0) => { flying = null; rested = performance.now() + 600; rigs.delete(c); const g = rig(c), q = g.sp; q.ring.v = 0; q.lidL.v = q.lidR.v = 0; q.sq.v = v; q.sq.s = w; g.soft = .80; g.mood = c.dataset.mood || 'idle'; g.play('wake'); box.classList.add('alive'); } };
  }
  const visible = () => new Promise((ok) => { const go = () => document.hidden ? document.addEventListener('visibilitychange', go, { once: true }) : ok(); if (!window.IntersectionObserver) return go(); const io = new IntersectionObserver((x) => { if (x.some((y) => y.isIntersecting && y.intersectionRatio > .4)) { io.disconnect(); go(); } }, { threshold: [0, .5, 1] }); io.observe(root); setTimeout(() => { io.disconnect(); ok(); }, 6000); });
  async function greet(c, onLand) {
    if (flying) return; const box = c.closest('.heroBox'), s = sheet('o-' + theme()); flying = true; box.classList.remove('alive'); box.style.visibility = 'hidden'; await Promise.race([Promise.all([visible(), s.wait.then(() => s.im.decode?.()).catch(() => {})]), new Promise((r) => setTimeout(r, 7000))]); still(c); solo(false); if (cv) cv.style.opacity = 0; c.style.opacity = 1;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); await new Promise((r) => setTimeout(r, 220)); box.style.visibility = ''; booted = true;
    const end = () => { if (flying !== true) return; flying = null; rested = performance.now(); box.classList.add('alive'); if (rigs.has(c)) rigs.delete(c); rig(c).clips = []; setTimeout(() => { if (star === c && !rig(c).to) rig(c).play('ringSpin'); }, 420); };
    if (!env.calm && box.animate && gl && !lost && cv) { for (let i = 0; i < 40 && !(full || lean); i++) await new Promise((r) => setTimeout(r, 25)); }
    const P = full || lean; if (P && !env.calm && box.animate && !lost && star === c) {
      const b = box.getBoundingClientRect(), W = innerWidth, H = innerHeight, S = swoop(min(W, 900), min(H, 900)), nest = document.createElement('div'); nest.className = 'fall'; nest.dataset.own = 1; const im = blob(P); nest.append(im); box.append(nest); c.style.opacity = 0; cv.style.opacity = 0;
      BEADS.forEach(([late, size]) => { const i = document.createElement('i'), F = swoop(min(W, 900), min(H, 900), late); i.style.width = i.style.height = size * 100 + '%'; i.style.left = i.style.top = 50 - size * 50 + '%'; nest.prepend(i); i.animate(F.frames.map(([x, y, t, sc, st, k]) => ({ transform: `translate(${fx2(x)}px,${fx2(y)}px) rotate(${fx2(t)}rad) scale(${fx2(sc * st)},${fx2(sc / Math.sqrt(st))})`, opacity: k > 0 ? 1 : 0 })), { duration: F.ms, easing: 'linear', fill: 'forwards' }); });
      const fly = im.animate(S.frames.map(([x, y, t, sc, st]) => ({ transform: `translate(${fx2(x)}px,${fx2(y)}px) rotate(${fx2(t)}rad) scale(${fx2(sc * st)},${fx2(sc / Math.sqrt(st))})` })), { duration: S.ms, easing: 'linear', fill: 'forwards' });
      let hit = false; const land = () => { if (hit) return; hit = true; flying = null; rested = performance.now(); rigs.delete(c); const r = rig(c), [, , t] = S.frames[S.frames.length - 1], q = r.sp; q.ring.v = 0; q.drops.v = .7; q.sq.v = .7; q.lidL.v = q.lidR.v = 0; q.x.s = 4.6 * cos(t); q.y.s = -4.6 * sin(t); q.roll.s = -5; q.scale.v = .9; r.soft = 1.1; r.mood = c.dataset.mood || 'idle'; r.play('land'); falling = nest; box.classList.add('alive'); onLand?.(); setTimeout(() => { if (falling === nest) { falling = null; nest.remove(); solo(false); c.style.opacity = live ? 0 : 1; } }, 700); };
      fly.onfinish = fly.oncancel = land; setTimeout(land, S.ms + 400); return;
    }
    c.style.opacity = 1;
    if (env.calm || !box.animate) { end(); onLand?.(); return; } const a = box.animate(FLY.frames, { duration: FLY.ms, easing: 'linear' }); a.onfinish = a.oncancel = end; setTimeout(() => onLand?.(), 1360);
  }
  // The other three spring out of the big one and land in their places.
  function burst(c) { if (env.calm || pour(c)) return; const b = c.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2; team().forEach((p, i) => { const q = p.c.getBoundingClientRect(), dx = x - q.x - q.width / 2, dy = y - q.y - q.height / 2, F = film(40, 900, (k, s) => { const v = spring(s, 9, .62), w = spring(s, 8, .7); return `translate(${fx2(dx * (1 - v))}px,${fx2(dy * (1 - w) - 50 * bell(k / .5))}px) scale(${fx2(max(.05, .1 + .9 * v))})`; }); p.pl.animate(F.frames, { duration: F.ms, delay: i * 95, easing: 'linear', fill: 'backwards' }); setTimeout(() => p.act('boing'), 620 + i * 95); }); }
  // Pulling: any character stretches toward your finger, keeps an eye on it, and wobbles back when you let go.
  const taffy = (dx, dy, n) => { const l = Math.hypot(dx, dy), a = Math.atan2(dy, dx), k = Math.tanh(l / n * .75), m = n * .34 * k; return { a, k: .5 * k, x: cos(a) * m, y: sin(a) * m }; };
  const shape = (t, e = 1) => `translate(${fx2(t.x * e)}px,${fx2(t.y * e)}px) rotate(${fx2(t.a)}rad) scale(${fx2(1 + t.k * e)},${fx2(1 - t.k * .46 * e)}) rotate(${fx2(-t.a)}rad)`;
  const letGo = (el, t) => { el.style.transform = ''; if (env.calm || !el.animate) return; const F = film(44, 950, (k, s) => shape(t, cos(s * 19) * exp(-s * 5))); F.frames[44] = { transform: 'none' }; el.animate(F.frames, { duration: F.ms, easing: 'linear' }); };
  let hold = null, swallow = 0;
  function grab(e) {
    if (hold || e.button) return; const h = e.target.closest?.('[data-toy],button'); if (!h || h.closest('x-di') || !root.contains(h)) return; let el, p = null, size, box;
    if (h.dataset.toy) { el = h.closest('.pull'); box = h.getBoundingClientRect(); } else { const b = [...h.querySelectorAll('.bot')].find((x) => { const q = x.getBoundingClientRect(); return e.clientX > q.x - 6 && e.clientX < q.right + 6 && e.clientY > q.y - 6 && e.clientY < q.bottom + 6; }); if (!b || !(p = pupOf.get(b))) return; el = p.pl; box = b.getBoundingClientRect(); }
    if (!el) return; size = max(44, box.width * (p ? 1 : .8)); hold = { id: e.pointerId, h, el, p, x: e.clientX, y: e.clientY, size, t: null, far: 0, toy: !p, at: performance.now() }; el.getAnimations?.().forEach((a) => a.cancel()); if (p) { p.held = true; clearTimeout(p.later); p.later = 0; }
  }
  function drag(e) {
    if (!hold || e.pointerId !== hold.id) return; const H = hold, dx = e.clientX - H.x, dy = e.clientY - H.y, l = Math.hypot(dx, dy); H.far = max(H.far, l); if (H.far < 7) return; if (!H.t) { try { H.h.setPointerCapture(H.id); } catch { /* gone */ } H.p?.do([() => { H.p.wide = 1; H.p.tl = 0; H.p.lids(1); }, 60000]); }
    H.t = taffy(dx, dy, H.size); H.el.style.transform = shape(H.t); const k = min(1, l / H.size * 1.3) / (l || 1); if (H.p) { const n = performance.now(); if (n - (H.g || 0) > 90) { H.g = n; H.p.gaze(dx * k, -dy * k, 200); } } else if (live) { const g = rig(star); g.drag = [dx * k * .1, -dy * k * .1]; env.touch = n0(); env.gaze = [dx * k, -dy * k]; }
  }
  const n0 = () => performance.now() / 1000;
  function drop(e) {
    if (!hold || e.pointerId !== hold.id) return; const H = hold; hold = null; if (H.p) H.p.held = false; if (live && star) rig(star).drag = null; if (!H.t) { if (H.toy && e.type === 'pointerup' && H.far < 9) { poke(H.h); H.h._tap?.(); } return; }
    letGo(H.el, H.t); swallow = performance.now(); if (H.p) H.p.do([() => H.p.look(H.t.k > .3 ? 'laugh' : 'happy'), 900], ...H.p.blink()); else if (live) { rig(star).play(H.t.k > .32 ? 'giggle' : 'arrive'); window.Light?.ripple(e.clientX, e.clientY); }
  }
  function start(el) {
    root = el; const st = document.createElement('style'), art = (n) => (window.ART || {})[n] || n + '.webp'; st.textContent = `${['day', 'night'].map((n) => ['grok', 'moon'].map((b) => `.${n} .twin .mv[data-b=${b}] .skin{background-image:url(${art(`twin-${b}-${n}`)})}`).join('')).join('')}.day .skin{background-image:url(${art('bodies-day')})}.night .skin{background-image:url(${art('bodies-night')})}.day .mv:is(${CREW.map((b) => `[data-b=${b}]`).join()}) .skin{background-image:url(${art('crew-day')})}.night .mv:is(${CREW.map((b) => `[data-b=${b}]`).join()}) .skin{background-image:url(${art('crew-night')})}.wi{background-image:url(${art('spin')})}.team{--rim:url(${art('rims')})}`; document.head.append(st); sheet('bodies-' + theme()); setTimeout(() => { sheet('crew-' + theme()); }, 2500); sheet('o-' + theme()); setInterval(flip, 40);
    cv = document.createElement('canvas'); cv.className = 'star'; cv.dataset.own = 1; cv.setAttribute('aria-hidden', 'true'); gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (gl) { cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; solo(false); }); cv.addEventListener('webglcontextrestored', () => { lost = false; build(); }); build(); } else cv = null;
    requestAnimationFrame(tick); setTimeout(() => { booted = true; }, 6000); addEventListener('resize', size); const spot = (e) => { look(e); if (!hold?.t) for (const p of pups) if (p.near() && p.on()) p.notice(e.clientX, e.clientY); };
    addEventListener('pointerdown', (e) => { spot(e); grab(e); }, { passive: true }); addEventListener('pointermove', (e) => { if (hold) return drag(e); if (e.pressure > 0 || e.pointerType === 'mouse') spot(e); }, { passive: true }); addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
    addEventListener('click', (e) => { if (performance.now() - swallow < 350) { swallow = 0; e.stopPropagation(); e.preventDefault(); } }, true); // a pull is not a tap
    root.addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse') return; const b = e.target.closest?.('button')?.querySelector('.bot'), p = b && pupOf.get(b); if (p && p !== hovered && ['idle', 'done'].includes(p.mood)) { hovered = p; p.do([() => p.look('wide'), 500], [() => p.rest(), 200]); roll(p.ac, 'tap'); } else if (!b) hovered = null; }); let hovered = null; return true;
  }
  const look = (e) => { env.touch = performance.now() / 1000; env.gaze = [max(-1, min(1, (e.clientX / innerWidth - .5) * 2.4)), max(-1, min(1, -(e.clientY / innerHeight - .32) * 2))]; };
  const play = (c, n, f) => { if (n === 'greet') return greet(c, f); const p = pupOf.get(c); if (p) return p.act(n); if (live && c === star) rig(c).play(n); else if (c && !flying) roll(c, FILMS[n] ? n : AS[n] || 'boing'); };
  // Every keystroke gets a glance from whoever is reading along.
  const typing = () => { env.touch = performance.now() / 1000; env.gaze = [.25 * sin(env.touch * 7), -.95]; for (const p of pups) { if (!p.on() || !p.near()) continue; if (p.c.closest('#bar')) { roll(p.ac, 'tap'); p.do([() => { p.wide = .5; p.lids(1); p.gaze(.3 + random() * .6, .8, 120); }, 900]); } else if (p.c.closest('.team') && p.mood === 'idle') p.do([() => p.gaze(0, -.95, 220), 1100]); } };
  const poke = (c) => { const p = pupOf.get(c); if (!p) return live && c === star ? rig(c).poke() : play(c, 'boing'); const n = performance.now(); p.hits = (p.hits || []).filter((x) => n - x < 2600); p.hits.push(n); if (p.hits.length > 5) { p.hits = []; return p.act('dizzy'); } p.act(p.last = pickOne(['boing', 'giggle', 'hop', 'spin', 'dance', 'melt'].filter((x) => x !== p.last))); };
  // A wave from a tap rolls across the screen. Each character looks over as it leaves, and is rocked when it arrives.
  function wave(x, y, force = 1) {
    if (env.calm || flying) return; const V = min(innerWidth, innerHeight) * 1.12, near = (c) => { const b = c.getBoundingClientRect(), dx = b.x + b.width / 2 - x, dy = b.y + b.height / 2 - y; return [dx, dy, Math.hypot(dx, dy) || 1]; };
    if (live && star?.isConnected) { const [dx, dy, l] = near(star); if (l < V * 1.4) later(l / V * 1000 + 60, () => { if (!live || flying) return; const r = rig(star), k = force * (1 - .5 * min(1, l / V)); r.sp.x.s += dx / l * 2.1 * k; r.sp.y.s -= dy / l * 2.1 * k; r.sp.roll.s += dx / l * -2.6 * k; r.sp.sq.s += 5 * k; r.idle = 0; }); }
    let n = 0; for (const p of pups) { if (n > 5 || !p.c.isConnected || !p.on() || !p.c.closest('.v.on') || !(p.mood === 'idle' || p.mood === 'sleep')) continue; const [dx, dy, l] = near(p.c); if (l > V * 1.3) continue; n++; if (p.mood === 'idle') later(random() * 160, () => p.do([() => p.gaze(max(-1, min(1, -dx / 150)), max(-1, min(1, dy / 150)), 260 + random() * 160), 1100])); later(l / V * 1000 + 60, () => p.act(force > .8 ? 'boing' : 'nod')); }
  }
  const toy = (c, onTap) => { c._tap = onTap; };
  window.Cast = { warm, wave, pod, hush: (x) => { hushed = x; }, start, toy, rig, env, IDS, scan, play, poke, typing, burst, clips: Object.keys(CLIPS), _live: () => live, _full: () => !!full, _trade: () => !!tp_, _test: { TRADE, CAST, hold: (x) => { held = x; stepBy = 0; }, step: (x) => { stepBy = x; }, busy: () => !!trade, Rig, FRAG, LEAN, env, CLIPS, CELL, REST, IDS } };
})();

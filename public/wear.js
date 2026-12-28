/* What they wear: real objects in the same scene as whoever has them on. Each is shaped around that one's own head, so nothing sinks in or floats, and each has weight. */
window.Wear = (() => {
  const LIST = ['beanie', 'beret', 'crown', 'flower', 'bow', 'phones', 'glasses', 'sprout'], { sin, cos, exp, max, min, abs, sign, PI } = Math;
  // Measured from each body: hat [middle, top of the head, lean, half its width], ears [half width, height, top of the band, size], face [middle, height, how far out, half the space between the eyes].
  const FIT = {
    o: { hat: [0, .60, 0, .58], sit: [.27, .44], ear: [.592, .05, .60, 1], face: [0, .03, .65, .18] }, claude: { hat: [.02, .72, 0, .43], sit: [.29, .50], ear: [.512, .06, .725, .95], face: [0, .03, .57, .175] }, chatgpt: { hat: [0, .565, 0, .58], sit: [.12, .42], ear: [.605, .06, .60, 1], face: [0, .03, .60, .175] },
    grok: { hat: [0, .62, 0, .58], sit: [.25, .44], ear: [.62, .05, .63, 1], face: [0, .03, .56, .175] }, moon: { hat: [.262, .54, -.45, .52], sit: [.22, .38], ear: [.50, .32, .60, .86], side: -.80, face: [.285, .005, .55, .125] },
    star: { hat: [0, .665, 0, .30], sit: [.42, .52], ear: [.665, .15, .74, .84], face: [0, -.01, .56, .166] }, cloud: { hat: [0, .565, 0, .53], sit: [.05, .44], ear: [.735, .03, .61, 1], face: [0, -.02, .51, .176] }, clover: { hat: [0, .55, 0, .51], sit: [.03, .44], ear: [.545, .10, .575, .95], face: [0, .01, .42, .165] },
    cube: { hat: [0, .54, 0, .54], sit: [-.01, .44], ear: [.545, .06, .545, 1], face: [-.01, .01, .625, .17] }, heart: { hat: [0, .475, 0, .54], sit: [-.01, .28], ear: [.635, .10, .50, .95], face: [0, .04, .43, .17] }, shroom: { hat: [0, .67, 0, .58], sit: [.12, .46], ear: [.688, .17, .68, .95], face: [0, -.17, .355, .118] },
    ghost: { hat: [0, .64, 0, .53], sit: [.25, .50], ear: [.532, .13, .64, 1], face: [0, .13, .58, .168] }, gem: { hat: [0, .48, 0, .47], sit: [-.01, .24], ear: [.635, .17, .485, .95], face: [0, .04, .69, .160] }
  };
  const HEAD = `
uniform float wi,zm,only;uniform vec4 hf,ear,fac,wp,wq;uniform vec2 beat,sit;
float MI;
float el3(vec3 p,vec3 r){float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/max(b,.001);}
float rbox(vec3 p,vec3 b,float r){p=abs(p)-b;return length(max(p,0.))+min(max(p.x,max(p.y,p.z)),0.)-r;}
float cap3(vec3 p,vec3 a,vec3 b,float r){vec3 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r;}
float pick(float a,float b,float m){if(b<a){MI=m;return b;}return a;}
// The head a thing has to go around. The two whose edges keep moving get a calm one, so a hat doesn't ripple with them.
float hd(float id,vec3 p){if(only>1.5)return length(p)-.6;if(id>1.5&&id<2.5)return min(shp(id,p),length(p)-.585);if(id>2.5&&id<3.5)return (length(vec3(p.xy,p.z*1.22))-.625)*.82;return shp(id,p);}
float item(float id,vec3 p){
 MI=0.;if(wi<.5||wp.w<.03)return 9.;float sc=wp.w;vec3 q=p,b;bool hat=wi<5.5||wi>7.5;
 if(hat){
  q.xy-=hf.xy;q.xy=r2(hf.z)*q.xy;q.xy-=wp.xy;float bb=max(length(q-vec3(0.,hf.w*.15,0.))-hf.w*1.62*sc,(q.y<0.?-q.y-hf.w*(max(sit.y,.30)+.42)*sc:0.));if(bb>.12)return bb;
  q.xy=r2(-wp.z)*q.xy;q.yz=r2(wq.y)*q.yz;q/=sc;b=q;b.xy=r2(-hf.z)*b.xy;b.xy+=hf.xy;
 }else if(wi<6.5){
  q.xy=r2(hf.z)*q.xy;q.y-=wp.y;q.x-=wp.x;q.xy-=vec2(0.,ear.y);q.xy=r2(-wp.z)*q.xy;q.yz=r2(wq.y)*q.yz;q/=sc;q.xy+=vec2(0.,ear.y);{float zb=max(abs(q.z)-.27,length(q.xy)-1.05);if(zb>.10)return zb;}b=q;b.xy=r2(-hf.z)*b.xy;
 }else{
  q=p-fac.xyz;q.xy-=wp.xy;{float zb=max(max(q.z-.06,-q.z-fac.z*.62),abs(q.y)-fac.w*1.35);if(zb>.08)return zb;}q.xy=r2(-wp.z)*q.xy;q.yz=r2(wq.y)*q.yz;q/=sc;b=q+fac.xyz;
 }
 float H=hd(id,b);
 if(hat){ // things that sit on top
  float s=hf.w,h=(H-.032)/s;q/=s;q.xz=r2(wq.x)*q.xz;vec2 j=wq.zw;float d=9.,an=atan(q.x,q.z),l=length(q.xz);
  if(wi<1.5){vec3 e=q-vec3(0.,-.42,0.);float S=smin(el3(e,vec3(.95,1.02,.95)),h-.055,.20),rb=abs(sin(an*13.)),top=smoothstep(.55,.1,q.y);
   d=max(S-.03+.030*rb*top,-(q.y+sit.y));MI=1.;float cu=max(abs(S-.035)-.035,abs(q.y+sit.y-.06)-.11)-.045+.022*abs(sin(an*17.));d=pick(d,cu,2.);
   vec3 c=vec3(j.x*.9,.78+j.y*.5,0.);vec3 f=q-c;float pm=length(f)-.27-.022*sin(f.x*26.+j.x*9.)*sin(f.y*26.)*sin(f.z*26.);d=pick(d,pm*.8,3.);}
  else if(wi<2.5){vec3 e=q-vec3(.10+j.x*.35,.13,.03);e.xy=r2(-.20-j.x*.6)*e.xy;float fl=length(e.xz);e.y+=.16*fl*fl*(1.+j.y*1.6)-.05;float S=el3(e,vec3(1.13,.30,1.10));float cov=max(h-.05,-(q.y+.20));d=smin(S,cov,.16);MI=4.;
   float bd=max(abs(h-.03)-.045,abs(q.y+.20)-.05)-.035;d=pick(d,bd,5.);vec3 k=vec3(.06+j.x*.3,.42,.02);d=pick(d,cap3(q,k,k+vec3(.05+j.x*.8,.17,0.),.048),5.);d*=.80;}
  else if(wi<3.5){float yb=-sit.x,R=.70+.13*(q.y-yb),S=l-R,k=pow(.5+.5*cos(an*5.),1.5),tp=yb+.42+.36*k;d=max(abs(S)-.040,max(q.y-tp,yb-q.y))-.022;MI=6.;d=pick(d,max(abs(S-.012)-.052,abs(q.y-yb-.05)-.040)-.028,6.);
   float a5=mod(an+.62832,1.25664)-.62832,rb=.70+.13*.80;vec3 g=vec3(sin(a5)*l,q.y-yb,cos(a5)*l);d=pick(d,length(g-vec3(0.,.86+.03*sin(t*5.+floor((an+.62832)/1.25664)*2.),rb+.01))-.092,7.);
   d=pick(d,el3(g-vec3(0.,.24,.745),vec3(.09,.115,.06)),8.);d*=.66;}
  else if(wi<4.5){vec3 f=q-vec3(j.x*.5,.33+j.y*.2,.16);f.xy=r2(-j.x*.7)*f.xy;f.yz=r2(-.42)*f.yz;float a=atan(f.x,f.y)+.12*sin(t*1.1)+beat.y,r=length(f.xy),am=mod(a+.3927,.7854)-.3927;vec3 pt=vec3(r*sin(am),r*cos(am)-.43,f.z-.24*r*r+.05);
   d=el3(pt,vec3(.185,.29,.085))*.8;MI=9.;d=pick(d,el3(f-vec3(0.,0.,.06),vec3(.215,.215,.13))-.010*sin(f.x*48.)*sin(f.y*48.),10.);
   vec3 g=q-vec3(0.,.02,.10);g.x=abs(g.x);g.xy=r2(-.20)*g.xy;d=pick(d,max(el3(g-vec3(.50,.06,0.),vec3(.34,.075,.17)),-9.),11.);d=pick(d,cap3(q,vec3(0.,-.12,.02),vec3(j.x*.3,.26,.10),.075),11.);}
  else if(wi<5.5){vec3 f=q-vec3(j.x*.25,.22+j.y*.12,.10);f.xy=r2(-j.x*.5)*f.xy;float sx=sign(f.x);f.x=abs(f.x);f.xy=r2(-.16-j.y*1.1-j.x*sx*.5)*f.xy;float w=mix(.26,1.,smoothstep(.02,.58,f.x));vec3 g=vec3(f.x-.46,f.y/w,f.z/mix(.55,1.,w));
   d=(el3(g,vec3(.44,.40,.25))-.018*sin(f.y*24./w)*smoothstep(.5,.1,f.x))*.62;MI=12.;d=pick(d,el3(vec3(f.x,f.y,f.z-.03),vec3(.155,.19,.185)),13.);
   vec3 u=q-vec3(0.,.14,.16);u.x=abs(u.x);d=pick(d,(rbox(vec3(r2(-.95)*(u.xy-vec2(.24,-.06)),u.z+.02),vec3(.055+.05*smoothstep(0.,.4,u.x),.20,.008),.028))*.8,12.);d=max(d,-(h-.005));}
  else{vec3 e=q;float k=clamp(e.y/.62,0.,1.2);e.x-=j.x*k*k*.85;float st=length(vec3(e.x,e.y-clamp(e.y,-.10,.58),e.z))-(.070-.018*k);d=st;MI=14.;vec3 f=q-vec3(j.x*.95,.58-abs(j.x)*.10,0.);f.xy=r2(-j.x*1.1)*f.xy;float sx=sign(f.x);f.x=abs(f.x);f.xy=r2(-.52-j.y*1.7-.10*sin(t*1.7+sx))*f.xy;f.yz=r2(1.02)*f.yz;f.y-=.28*f.x*f.x-.02;
   float lf=el3(f-vec3(.40,.02,0.),vec3(.44,.085,.30*mix(1.,.58,smoothstep(.3,.8,f.x))));lf+=.016*smoothstep(.030,.0,abs(f.z))*smoothstep(.8,.6,f.x);d=pick(d,lf*.78,15.);d=pick(d,length(q-vec3(0.,.0,0.))-.12,14.);}
  return d*s*sc*.90;}
 if(wi<6.5){ // over the top, one on each side
  float c=ear.w;
  vec2 v=abs(vec2(q.x,max(q.y-ear.y,0.)))/vec2(ear.x+.075,ear.z-ear.y+.060);float n=2.4,k=pow(pow(v.x,n)+pow(v.y,n)+1e-5,1./n),S=min((k-1.)*min(ear.x,ear.z-ear.y),H-.050);
  float cut=max(ear.y+.06-q.y,abs(q.x)-ear.x-.10);float d=max(max(abs(S-.014)-.016,abs(q.z)-.058*c-.012),cut)-.016;MI=16.;d=pick(d,max(max(abs(S+.006)-.018,abs(q.z)-.044*c),max(cut,abs(q.x)-ear.x*.55))-.020,17.);
  float pu=1.+.09*beat.x;vec3 e=vec3(abs(q.x)-(ear.x+.085+.02*beat.x+abs(wq.z)*.10),q.y-ear.y+.0,q.z);float r=length(e.yz);
  d=pick(d,(length(vec2(max(abs(e.x-.012)-.030,0.),max(r-.150*c*pu,0.)))-.042),18.);d=pick(d,length(vec2(r-.135*c,e.x+.062))-.052*c,17.);d=pick(d,length(vec2(max(abs(e.x-.056)-.008,0.),abs(r-.095*c*pu)))-.018,19.);
  d=pick(d,cap3(q,vec3(sign(q.x)*(ear.x+.085),ear.y+.10*c,0.),vec3(sign(q.x)*(ear.x+.078),ear.y+.20*c+.02,0.),.030),16.);return d*sc*.84;}
 { // in front of the eyes
  float hs=fac.w,rl=hs*.92,sx=abs(q.x);vec2 u=vec2(sx-hs,q.y);
  float d=length(vec2(length(u)-rl,q.z))-.026;MI=20.;d=pick(d,length(vec2(length(vec2(q.x,q.y+.012-.05*hs/.17))-(hs-rl)*1.15,q.z-.004))-.020,20.);if(q.y<-.0&&MI==20.&&sx<hs-rl){d=max(d,-(q.y+.004));}
  float ex=hs+rl;d=pick(d,cap3(vec3(sx,q.yz),vec3(ex+.004,.022,-.002),vec3(ex+.045,.022,-.07),.024),20.);
  float S=H-.016;d=pick(d,max(max(abs(S)-.006,abs(q.y-.022)-.010),max(ex-sx,max(q.z+.03,-(q.z+fac.z*.46))))-.013,20.);d=pick(d,cap3(vec3(sx,q.yz),vec3(ex+.045,.022,-.07),vec3(ex+.03,.022,-.24),.020),20.);return d*sc*.9;}
}
void cloth(float M,vec3 L,out vec3 B,out float gl,out float me,out float em){
 gl=.25;me=0.;em=0.;B=vec3(.2,.34,1.);vec3 q=L;q.xy-=hf.xy;q.xy=r2(hf.z)*q.xy;q/=hf.w;
 if(M<1.5){B=vec3(.13,.27,.96);float a=atan(q.x,q.z);B=mix(B,vec3(1.,.86,.36),smoothstep(.02,.05,q.y+.02)*smoothstep(.20,.17,q.y+.02));B*=.86+.18*abs(sin(a*13.));}
 else if(M<3.5)B=vec3(1.,.93,.86);else if(M<4.5){B=vec3(.93,.10,.20);gl=.12;}else if(M<5.5){B=vec3(.50,.03,.09);gl=.12;}
 else if(M<6.5){B=vec3(1.,.66,.10);gl=1.;me=1.;}else if(M<7.5){B=vec3(1.,.93,.86);gl=1.2;}
 else if(M<8.5){float k=floor((atan(q.x,q.z)+.62832)/1.25664);B=abs(k)<.5?vec3(1.,.06,.20):abs(k)<1.5?vec3(.08,.42,1.):vec3(.04,.80,.42);gl=1.6;em=.18;}
 else if(M<9.5){B=vec3(1.,.95,.98);gl=.3;}else if(M<10.5){B=vec3(1.,.70,.06);gl=.2;}else if(M<11.5)B=vec3(.16,.74,.26);
 else if(M<12.5){vec2 g=fract(q.xy*3.4+vec2(0.,floor(q.x*3.4)*.5))-.5;B=mix(vec3(1.,.20,.46),vec3(1.,.93,.96),smoothstep(.24,.19,length(g)));gl=.55;}else if(M<13.5){B=vec3(.86,.08,.32);gl=.55;}
 else if(M<14.5){B=vec3(.30,.74,.20);}else if(M<15.5){B=vec3(.32,.90,.26);gl=.5;}
 else if(M<16.5){B=vec3(.97,.95,1.);gl=1.;}else if(M<17.5){B=vec3(.17,.17,.25);gl=.15;}else if(M<18.5){B=vec3(1.,.36,.30);gl=.9;}else if(M<19.5){B=.62+.38*cos(t*1.6+vec3(0.,2.1,4.2));em=.75+.6*beat.x;gl=.6;}
 else{B=vec3(.17,.10,.34);gl=1.6;}}
vec3 dress(vec3 P,vec3 rd,vec3 n,vec3 L,float id){
 vec3 B;float gl,me,em;cloth(MI,L,B,gl,me,em);float nv=clamp(dot(n,-rd),0.,1.),df=max(0.,dot(n,normalize(vec3(-.45,.72,.62)))),up=.5+.5*n.y;vec3 rf=reflect(rd,n);
 float ao=1.;if(only<1.5){ao=.38;for(int i=0;i<2;i++){float k=i==0?.05:.12;ao+=.31*body(loc(P+n*k))*scl/k;}ao=clamp(ao,.38,1.);}
 vec3 amb=mix(vec3(.20,.21,.30),vec3(.40,.41,.46),day)*(.55+.6*up)+soak(n)*mix(.95,.55,day);vec3 c=B*(amb+vec3(1.02,.98,.94)*df*mix(.80,.74,day))*ao;c+=B*B*pow(1.-nv,2.2)*.38*ao;
 vec3 ev=env(rf);float fr=.04+.96*pow(1.-nv,5.);c=mix(c,c*.42+B*ev*1.15*ao,me*.72);c+=ev*(fr*.55+.05)*gl*ao;vec3 hv=normalize(normalize(vec3(-.55,.8,.7))-rd);c+=pow(max(dot(n,hv),0.),mix(26.,110.,clamp(gl,0.,1.)))*(.10+.75*min(gl,1.2))*mix(vec3(1.),B+.35,me);
 return mix(c,B*(.8+.5*em),clamp(em,0.,1.)*.8);}
// How much of the light a thing takes away from the body under it.
float shade(vec3 L,float id){if(wi<.5||wp.w<.03||only>1.5)return 1.;vec3 ld=normalize(vec3(-.28,.80,.55))*R;float s=1.,k=1.;for(int i=0;i<4;i++){float o=i==0?0.:i==1?.05:i==2?.13:.24,w=i==0?.060:i==1?.035:i==2?.06:.10,d=item(id,L+ld*o)/w;if(i==0)k=clamp(d,0.,1.);else s=min(s,d);}float th=wi>5.5&&wi<7.5?.86:.56;return mix(th,1.,smoothstep(0.,1.,s))*mix(.5+th*.4,1.,k);}
// Real lenses: thin glass with the room sliding across it.
vec2 lens(vec3 a,vec3 dir){if(wi<6.5||wi>7.5||wp.w<.03)return vec2(0.);vec3 q=a-fac.xyz,d=dir;q.xy-=wp.xy;q.xy=r2(-wp.z)*q.xy;d.xy=r2(-wp.z)*d.xy;q.yz=r2(wq.y)*q.yz;d.yz=r2(wq.y)*d.yz;q/=wp.w;float k=-q.z/d.z;vec2 u=(q+d/wp.w*k).xy;float s=abs(u.x)-fac.w,rl=fac.w*.92,r=length(vec2(s,u.y));float in_=smoothstep(rl,rl-.012,r);
 float g=u.x+u.y*.55+.05*sin(t*.9)+wq.z*.6,st=smoothstep(.030,.012,abs(mod(g+.10,fac.w*2.)-fac.w*.72))+.7*smoothstep(.014,.004,abs(mod(g+.10,fac.w*2.)-fac.w*.42));return vec2(in_,in_*(.10+.34*st+.25*smoothstep(rl*.6,rl,r)));}
`;
  // Puts them into the characters' shader.
  const into = (src) => [['vec3 loc(vec3 p){', HEAD.split('void cloth(')[0].replace('float item(', 'float item(') + 'vec3 loc(vec3 p){'], ['vec3 rp(vec3 p){', 'vec3 rp(vec3 p){'],
    ['vec3 ro=vec3(u*.86,3.)', 'u*=zm;vec3 ro=vec3(u*.86,3.)'], ['+.4*m*(1.-m));', '+.4*m*(1.-m))+(wi>.5?.34+.6*max(wp.y,0.)+hf.w*.7:0.);'], ['i<52;i++', 'i<66;i++'],
    ['vec2 map(vec3 w){vec3 p=loc(w);float a=body(p),b=halo(p);return vec2(min(a,b)*scl,a*scl);}', 'vec2 map(vec3 w){vec3 p=loc(w);float a=only>1.5?9.:body(p),b=min(halo(p),item(m<.5?ia:ib,p));return vec2(min(a,b)*scl,a*scl);}'],
    ['void main(){', 'void cloth(' + HEAD.split('void cloth(')[1] + 'void main(){'],
    ['if(isR)o=', 'float iD=item(m<.5?ia:ib,L);if(iD<body(L)+(only>1.5?9.:0.)&&iD<halo(L)){o=dress(P,rd,n,L,m<.5?ia:ib);}else if(isR)o='],
    ['c*=1.-.20*smooth', 'c*=shade(L,id);c*=1.-.20*smooth'],
    ['float g=exp(-max(mb,0.)', 'vec2 gs=vec2(0.);if(wi>6.5&&wi<7.5){vec3 la=loc(ro),lb=loc(ro+rd);gs=lens(la,lb-la);o=mix(o,vec3(.93,.97,1.),gs.y);al=max(al,gs.y);}float g=only>.5?0.:exp(-max(mb,0.)']]
    .concat([['if(ring>.05){float ra=', 'if(ring>.05&&wi<.5){float ra='],
    ['vec3 n=normalize(z.xyy*map(P+z.xyy*e.x).x+z.yyx*map(P+z.yyx*e.x).x+z.yxy*map(P+z.yxy*e.x).x+z.xxx*map(P+z.xxx*e.x).x);', 'vec3 n=vec3(0.);for(int i=0;i<4;i++){vec3 q=i==0?z.xyy:i==1?z.yyx:i==2?z.yxy:z.xxx;n+=q*map(P+q*e.x).x;}n=normalize(n);'],
    ['float d=m<=0.?shp(ia,p):m>=1.?shp(ib,p):mix(shp(ia,p),shp(ib,p),smoothstep(0.,1.,m)),w=4.*m*(1.-m);', 'float d=shp(ia,p),w=4.*m*(1.-m);if(m>0.)d=mix(d,shp(ib,p),smoothstep(0.,1.,m));']]).reduce((s, [a, b]) => { if (!s.includes(a)) throw Error('wear hook ' + a); return s.replace(a, () => b); }, src);

  /* ---------- weight ---------- */
  // How each one behaves: how loosely it sits, how high it hops, how far its loose part swings.
  const WAY = { beanie: [150, 9, .8, 1.5], beret: [120, 8, .9, 1.7], crown: [190, 9, 1.3, .8], flower: [170, 9, .8, 1.6], bow: [180, 9, .8, 1.5], phones: [210, 11, .7, .9], glasses: [230, 12, .9, .8], sprout: [240, 12, .6, 2.1] };
  class Ride {
    constructor() { Object.assign(this, { on: 'none', want: 'none', bot: '', k: 0, kv: 0, y: 0, yv: 0, x: 0, xv: 0, r: 0, rv: 0, yaw: 0, yw: 0, tip: 0, tv: 0, jx: 0, jxv: 0, jy: 0, jyv: 0, last: null, beat: 0, spin: 0 }); }
    set(w, bot, busy) { this.want = busy ? 'none' : w; this.next = bot; }
    // p: where the head is and how it is moving. The thing on it is late, then overshoots.
    step(dt, g, level, t) {
      const f0 = (FIT[this.bot] || FIT.o)?.hat || [0, .6, 0, .5];
      if (this.on !== this.want || this.bot !== this.next) { if (this.on === 'none' || this.k < .06) { this.on = this.want; this.bot = this.next; this.k = 0; this.kv = 0; this.last = null; if (this.on !== 'none') { this.y = 1.15; this.yv = -.4; this.r = (Math.random() < .5 ? -1 : 1) * .5; this.k = .55; this.fall = true; } } else { this.kv -= dt * 90; this.y += dt * 2.6; this.r += dt * 5; } }
      const goal = this.on === this.want && this.bot === this.next && this.on !== 'none' ? 1 : 0; const n = max(1, Math.ceil(dt / .006)), h = dt / n, [K, D, hop, swing] = WAY[this.on] || WAY.crown, p = g.sp, roll = p.roll.v + (g.flip || 0), sq = 1 + p.sq.v * .42, top = f0[1] / sq, hx = p.x.v + top * -sin(roll), hy = p.y.v + top * cos(roll), yaw = p.yaw.v + (g.turn || 0);
      const L = this.last || { hx, hy, vx: 0, vy: 0, roll, yaw, rv: 0 }, vx = (hx - L.hx) / dt, vy = (hy - L.hy) / dt, ax = max(-60, min(60, (vx - L.vx) / dt)), ay = max(-60, min(60, (vy - L.vy) / dt)), rv = (roll - L.roll) / dt, ra = max(-160, min(160, (rv - L.rv) / dt)), dy = yaw - L.yaw; this.last = { hx, hy, vx, vy, roll, yaw, rv }; let hit = 0;
      this.yaw = max(-1.1, min(1.1, this.yaw - (abs(dy) < 1 ? dy * .9 : 0)));
      for (let i = 0; i < n; i++) {
        if (goal) { this.kv += ((1 - this.k) * 320 - this.kv * 19) * h; } this.k = max(0, this.k + this.kv * h);
        const g0 = this.fall ? 15 : K * .16 * this.y + 6.5 * (this.y > .001); this.yv += (-g0 - ay * hop * .62 - this.yv * (this.fall ? .3 : 1.4)) * h; this.y += this.yv * h; if (this.y < 0) { this.y = 0; if (this.yv < -.9) { hit = max(hit, -this.yv); this.fall = false; this.jyv += this.yv * 2.2; } this.yv *= this.yv < -.35 ? -.42 : 0; } this.y = min(this.y, this.fall ? 1.3 : .36);
        this.xv += (-this.x * K - this.xv * D - ax * .16) * h; this.x += this.xv * h; this.rv += (-this.r * K * .9 - this.rv * D * .8 + ax * .95 - ra * .26) * h; this.r += this.rv * h; this.yw += (-this.yaw * 60 - this.yw * 7) * h; this.yaw += this.yw * h; this.tv += (-this.tip * K - this.tv * D - ay * .20) * h; this.tip += this.tv * h;
        const a = 175, b = 6.2; this.jxv += (-this.jx * a - this.jxv * b + (ax * .95 - ra * .32) * swing) * h; this.jx += this.jxv * h; this.jyv += (-this.jy * a * 1.2 - this.jyv * b - ay * .85 * swing) * h; this.jy += this.jyv * h;
      }
      const lim = (v, m) => m * Math.tanh(v / m); this.beat += ((g.mood === 'speak' ? .5 + .5 * abs(sin(t * 7)) : level > .05 ? level : max(0, sin(t * 3.4)) ** 6 * .55) - this.beat) * min(1, dt * 16); this.spin += dt * (.15 + abs(this.jxv) * .12);
      this.out = { x: lim(this.x, .05), y: this.y, r: lim(this.r, this.fall ? .8 : .40), k: this.k, yaw: lim(this.yaw, .9), tip: lim(this.tip, .16), jx: lim(this.jx, .62), jy: lim(this.jy, .46) }; return hit;
    }
    uniforms(gl, U) { const i = LIST.indexOf(this.on) + 1, o = this.out, f = FIT[this.bot] || FIT.o; if (!U.wi) return; const q = i === 0 || !o || !f; gl.uniform1f(U.wi, q ? 0 : i); if (U.only) gl.uniform1f(U.only, 0); if (q) return gl.uniform4f(U.wp, 0, 0, 0, 0);
      const face = i === 7, side = i === 6, r = side ? o.r * .55 : face ? o.r * .5 : o.r, w = f.hat[3]; // when it leans it also lifts, so its low edge never goes into the head
      gl.uniform4f(U.hf, f.hat[0], f.hat[1], side ? f.side || 0 : f.hat[2], w); gl.uniform4f(U.ear, ...f.ear); gl.uniform4f(U.fac, f.face[0] + (this.gx || 0) * .055, f.face[1] + (this.gy || 0) * .045, f.face[2], f.face[3]); gl.uniform4f(U.wp, side ? 0 : o.x, face ? max(-.03, o.y * .8 - (this.fall ? 0 : abs(o.jy) * .05)) : o.y * (side ? .8 : 1) + abs(r) * w * (side ? .12 : .38), -r, max(.02, o.k)); gl.uniform4f(U.wq, o.yaw, face ? 0 : o.tip, o.jx, o.jy); gl.uniform2f(U.beat, this.beat, this.spin); if (U.sit) gl.uniform2f(U.sit, ...f.sit); }
  }
  // The same scene with the body left out: just the thing and the shade it throws, to lay over a small character.
  const layer = (src) => [['float MI;', 'float MI,ITM,SH;'], ['{o=dress(', '{ITM=1.;o=dress('], ['c*=shade(L,id);', 'SH=shade(L,id);c*=SH;'], ['void main(){', 'void main(){ITM=0.;SH=1.;'], ['gl_FragColor=vec4(o,clamp(oa,0.,1.))*ed;}', 'float ly=gs.y;gl_FragColor=ITM>.5?vec4(o,cov):vec4(vec3(.93,.97,1.)*ly*max(cov,step(.001,ly)),max(cov*(1.-SH*(1.-ly)),ly));}']].reduce((q, [a, b]) => { if (!q.includes(a)) throw Error('layer hook ' + a); return q.replace(a, () => b); }, src);
  // One still thing on one still head, for baking.
  const pose = (gl, U, bot, w, only = 0, k = 1) => { const r = new Ride(); r.on = r.want = w; r.bot = r.next = bot; r.out = { x: 0, y: 0, r: 0, k, yaw: 0, tip: 0, jx: 0, jy: 0 }; r.uniforms(gl, U); if (U.only) gl.uniform1f(U.only, only); };
  const TALL = { beanie: 1.06, beret: .62, crown: .86, flower: .84, bow: .74, sprout: .82, phones: .12, glasses: 0 }, stance = (bot, w) => { const f = FIT[bot] || FIT.o; if (!(w in TALL)) return [1, 0]; if (w === 'glasses') return [1, 0]; const h = (w === 'phones' ? f.ear[2] + .1 : f.hat[1] + f.hat[3] * TALL[w]) * 1.14, k = min(1, max(.82, 1.27 / h)); return [w === 'phones' ? min(k, 1.0 / ((f.ear[0] + .2) * 1.14)) : k, w === 'phones' ? 0 : -.05 - .10 * min(1, max(0, h - .95) / .4)]; };
  return { LIST, FIT, FZ: 1.6, layer, into, Ride, pose, stance, ZOOM: 1.5 };
})();

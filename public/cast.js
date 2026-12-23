/* The cast: four living 3D characters drawn by one shader, each with its own body, moods and habits. */
(() => {
  const IDS = ['o', 'claude', 'chatgpt', 'grok'];
  const FRAG = `precision highp float;
uniform vec4 vp;uniform mat3 R;uniform vec2 pos,gaze,lid,mouth;uniform vec3 lc;
uniform float t,ia,ib,m,sq,scl,happy,wide,fx,spin,tilt,drops,ring,day,px,dizzy,glow;uniform vec4 lobe[3];uniform vec3 drop[4],wob,star;uniform mat3 Q;
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
mat2 r2(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float shp(float id,vec3 p){
 if(id<.5)return length(p)-.6;
 if(id<1.5){float up=smoothstep(-.2,1.,p.y),w=(.13*sin(wob.x+p.y*2.)+wob.y)*up*(1.+fx*.8);vec3 q=p;q.x-=w;q.z-=wob.z*up;
  float d=length(q-vec3(0.,-.14,0.))-.53;d=smin(d,length(q-vec3(.03,.33+.05*fx,0.))-.23,.34);return smin(d,length(q-vec3(.02,.6+.18*fx,0.))-.085,.36);}
 if(id<2.5){float d=9.;d=smin(length(p-lobe[0].xyz)-lobe[0].w,length(p-lobe[1].xyz)-lobe[1].w,.2);return smin(d,length(p-lobe[2].xyz)-lobe[2].w,.2);}
 vec3 q=abs(p)+1e-4;q=q*sqrt(q);float d=(pow(q.x+q.y+q.z,.66667)-.7)*.8;if(abs(fx)>.02)d+=fx*.012*sin(p.x*17.+t*9.)*sin(p.y*17.-t*7.);return d;}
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
 else{A=vec3(.07,.03,.32);B=vec3(.31,.27,1.);C=vec3(.76,.8,1.);F=vec3(.9,.4,1.);}}
float box(vec2 p,vec2 b,float r,float s){p=abs(p)-b+r;return smoothstep(s,-s,length(max(p,0.))+min(max(p.x,p.y),0.)-r);}
vec3 env(vec3 d){vec3 c=mix(vec3(.02,.02,.05),mix(vec3(.2,.21,.32),vec3(.62,.64,.72),day),smoothstep(-.5,1.,d.y));
 float z=max(d.z+.35,.12);vec2 k=d.xy/z;c+=2.6*box(k-vec2(-.6,1.18),vec2(.46,.3),.12,.05);c+=1.2*vec3(.85,.9,1.)*box(k-vec2(1.35,.25),vec2(.13,.85),.1,.12);
 c+=(lc*.9+.08)*smoothstep(.1,-1.,d.y);return c;}
float eye(vec2 p,float s,float id,float l){
 vec2 z=id<.5?vec2(.052,.118):id<1.5?vec2(.072,.106):id<2.5?vec2(.08,.084):vec2(.06,.112);
 if(id>2.5)p=r2(-s*.17)*p; if(dizzy>.5){float a=atan(p.y,p.x),r=length(p);return max(abs(sin(a*.5+r*40.-t*9.*s))*.03-.012,r-.108);}
 if(happy>.5){vec2 q=p+vec2(0.,.045);return max(abs(length(q)-.088)-.027,-q.y);}
 z*=1.+vec2(.1,.24)*wide;z.y=max(z.y*l,.013);float r=min(z.x,z.y);vec2 b=abs(p)-z+r;return length(max(b,0.))+min(max(b.x,b.y),0.)-r;}
void main(){
 vec2 u=((gl_FragCoord.xy-vp.xy)/vp.zw*2.-1.)*1.3;vec3 ro=vec3(u*.86,3.),rd=normalize(vec3(u*.05,-1.));
 float s=1.45,mn=9.,ms=3.,mb=9.;vec2 h=vec2(9.);float hit=0.;
 float far=scl*(ring>.02?1.1:.84+.3*max(fx,0.)+.55*drops)*(1.+.7*abs(sq)+.4*m*(1.-m));
 if(length(u*.86+rd.xy*3.-pos)>far){h=map(ro+rd*3.);mb=h.y;}
 else for(int i=0;i<52;i++){h=map(ro+rd*s);mb=min(mb,h.y);if(h.x<mn){mn=h.x;ms=s;}if(h.x<.0022){hit=1.;break;}s+=h.x*.86;if(s>4.6)break;}
 float w=4.*m*(1.-m);vec3 A,B,C,F,A2,B2,C2,F2;pal(ia,A,B,C,F);
 float cov=hit>.5?1.:smoothstep(px*1.6,0.,mn);vec3 o=vec3(0.);float al=0.;
 float dg=9.;
 vec3 P=ro+rd*(hit>.5?s:ms),L=loc(P);
 if(m>0.){pal(ib,A2,B2,C2,F2);float k=smoothstep(.3,.56,m+.13*sin(L.y*4.+t*3.)*w+.1*sin(L.x*6.-t*4.)*w);A=mix(A,A2,k);B=mix(B,B2,k);C=mix(C,C2,k);F=mix(F,F2,k);}
 if(cov>0.){
  vec2 e=vec2(.0035+px*.4,0.);vec2 z=vec2(1.,-1.);vec3 n=normalize(z.xyy*map(P+z.xyy*e.x).x+z.yyx*map(P+z.yyx*e.x).x+z.yxy*map(P+z.yxy*e.x).x+z.xxx*map(P+z.xxx*e.x).x);
  float nv=clamp(dot(n,-rd),0.,1.),fr=.045+.955*pow(1.-nv,5.);vec3 rf=reflect(rd,n);bool isR=halo(L)<body(L);
  float lit=.5+.5*dot(n,normalize(vec3(-.5,.75,.55)));
  if(isR){vec3 q=rp(L);float an=atan(q.z,q.x);vec3 ir=.6+.4*cos(an*2.+t*.7+vec3(0.,2.1,4.2));vec3 rc=mix(mix(vec3(.95),ir,.4),mix(vec3(.13,.13,.2),ir*.45,.35),day);o=rc*(.35+.75*lit)*(.55+.6*pow(.5+.5*sin(an-spin*2.),3.))+env(rf)*.35;}
  else{
   vec3 q=L-n*R*.0+.0;q=L*(1.-.16*nv);float f=1.5*q.x+1.2*sin(2.9*q.y+t*.45+ia*2.)+.9*sin(2.6*q.z-t*.4)+.8*sin(3.3*q.y-2.4*q.x+t*.3);
   float sw=.5+.5*sin(f*2.3+.6*sin(q.y*6.-t*.5));vec3 c=mix(A,B,.12+.88*smoothstep(.12,.95,sw*.72+lit*.4));c+=C*pow(sw,6.)*(m<.5&&ia<.5?.62:.4)*(.3+lit);
   c*=.34+.92*lit*lit+.12;c+=B*pow(1.-nv,1.6)*.5*(.4+.6*lit)+F*pow(1.-nv,3.)*.6;c+=C*glow*.25;
   vec3 dr=normalize(L+vec3(0.,.02,0.));vec2 fc=vec2(atan(dr.x,dr.z),asin(clamp(dr.y,-1.,1.)))*.56;float ex=.172;float front=smoothstep(-.05,.25,L.z);
   vec2 fp=fc-vec2(gaze.x*.13,.035+gaze.y*.1);float id=m<.5?ia:ib;float dark=id<.5?1.:0.;
   float pit=smoothstep(.4,.1,length(fp*vec2(.85,1.15)))*front;c=mix(c,dark>.5?vec3(.74,.77,.88)*(.5+.55*lit):A*1.25+B*.1,pit*(dark>.5?.72:.62)*(1.-w));
   float sh=clamp(1.05-lit*1.15,0.,1.);vec2 cell=fract(r2(.785)*fc*46.)-.5;float dot_=smoothstep(.42*sh+.1,.42*sh-.1,length(cell))*smoothstep(.02,.008,px);c+=dot_*sh*(dark>.5?vec3(-.09,-.085,-.03):mix(B,C,.4)*.2);
   c+=env(rf)*fr*1.05+env(rf)*(dark>.5?.34*(1.-w):.1);vec3 hv=normalize(normalize(vec3(-.55,.8,.7))-rd);c+=pow(max(dot(n,hv),0.),90.)*.9*(1.-pit*.7);
   float op=1.-w*1.1;if(op>.05){
    float ch=(smoothstep(.09,.02,length((fp-vec2(ex+.085,-.1))*vec2(.8,1.2)))+smoothstep(.09,.02,length((fp+vec2(ex+.085,.1))*vec2(.8,1.2))))*happy*front;c=mix(c,F,ch*.4);
    float El=eye(fp+vec2(ex,0.),-1.,id,lid.x*op),Er=eye(fp-vec2(ex,0.),1.,id,lid.y*op),E=min(El,Er),aa=.004+px*.62;
    vec3 ec=dark>.5?vec3(.035,.035,.075):mix(vec3(1.,.995,.97),C,.18+.5*smoothstep(.02,-.12,fp.y));
    if(dark<.5)c+=C*exp(-max(E,0.)*26.)*.42*front*(.6+.4*glow);
    c=mix(c,ec,smoothstep(aa,-aa,E)*front*op);
    if(dark>.5&&happy<.5&&dizzy<.5){vec2 hl=vec2(-.012,.045*min(lid.x,1.));float c1=min(length(fp+vec2(ex,0.)-hl),length(fp-vec2(ex,0.)-hl));c+=smoothstep(.02,.012,c1)*front*step(.45,lid.x)*.95;}
    float mo=mouth.x,sm=mouth.y;if(mo+abs(sm)>.04){vec2 q2=fp+vec2(0.,.165);float M;if(mo>.06){vec2 r=vec2(.036+.03*sm+.018*mo,.012+.062*mo);q2.y+=.012*sm;M=(length(q2/r)-1.)*min(r.x,r.y);}else{q2.y-=.05*sign(sm);M=max(abs(length(q2)-.064)-.011,q2.y*sign(sm)+.018);}
     vec3 mc=dark>.5?vec3(.05,.05,.1):mix(A*.35,ec,mo>.06?0.:1.);c=mix(c,mc,smoothstep(aa,-aa,M)*front*op*smoothstep(.04,.14,mo+abs(sm)));}}
   o=c;}
  o=o/(1.+max(max(o.r,max(o.g,o.b))-1.,0.)*.55);al=cov;}
 float g=exp(-max(mb,0.)*(day>.5?10.:7.5))*(.36+.3*glow)*(ia<.5&&m<.5?.55:1.)*(1.-al);vec3 gc=mix(B,F,.25);o=o*al+gc*g*(day>.5?.75:1.);float oa=al+(1.-al)*g*(day>.5?.75:.5);
 if(ring>.05){vec3 c=star;vec2 v=abs(u*.86+rd.xy*3.-pos-c.xy);bool beh=c.z<0.&&al>.5&&P.z>c.z;
  if(!beh){float st=sqrt(v.x)+sqrt(v.y),sv=smoothstep(.36,.27,st)*ring;vec3 sc=mix(vec3(1.),.6+.4*cos(t*.9+vec3(0.,2.1,4.2)),.55);if(day>.5)sc*=.72;o=mix(o,sc,sv);oa=max(oa,sv);float gg=exp(-length(v)*15.)*.55*ring*(1.-day*.6);o+=sc*gg;oa=max(oa,min(1.,oa+gg*.5));}}
 vec2 ev=abs((gl_FragCoord.xy-vp.xy)/vp.zw*2.-1.);float ed=smoothstep(1.,.88,max(ev.x,ev.y));gl_FragColor=vec4(o,clamp(oa,0.,1.))*ed;}`;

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
    ringSpin: [1.9, (o, k) => { o.spin += 15 * bell(k); o.y += .06 * bell(k); o.ex = sin(k * 14) * .8; }],
    ringHat: [2.1, (o, k) => { const b = sm(0, .28, k) * (1 - sm(.72, 1, k)); o.tilt += .85 * b; o.pitch += .18 * b; o.happy = k > .2 && k < .8 ? 1 : 0; o.smile += b; }],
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
    dizzy: [2.8, (o, k, s) => { const b = 1 - sm(.72, 1, k); o.dizzy = k < .82 ? 1 : 0; o.roll += .38 * sin(s * 5) * b; o.x += .1 * sin(s * 3.6) * b; o.mouth += .25 * b; }],
    cheer: [1.7, (o, k, s) => { const j = abs(sin(k * PI * 2)); o.y += .32 * j * (1 - k * .5); o.sq += .3 * (.45 - j); o.happy = 1; o.smile += 1; o.mouth += .55 * bell(k); o.turn += sm(.1, .6, k) * 2 * PI; o.glow += bell(k); o.fx += .5 * bell(k); }],
    sad: [2.4, (o, k) => { const b = bell(k); o.pitch += .26 * b; o.sq += .28 * b; o.ey = -.9 * b; o.lid *= 1 - .4 * b; o.smile -= b; }],
    greet: [2.7, (o, k, s) => { const a = sm(0, .36, k); o.scale *= .12 + .88 * a + .16 * bell((k - .24) / .22); o.x += (1 - a) * -1.05 * cos(k * 6); o.y += (1 - a) * 1.35 + .16 * bell((k - .3) / .25); o.turn += (1 - sm(0, .48, k)) * -4 * PI; o.spin += 26 * (1 - sm(.1, .6, k)); o.sq += k > .33 ? .5 * cos((s - .9) * 13) * exp(-(s - .9) * 4.2) : -.35; const h = sm(.52, .64, k) * (1 - sm(.86, 1, k)); o.tilt += .85 * h; o.pitch += .2 * h; o.happy = k > .55 && k < .9 ? 1 : 0; o.smile += h; }],
    arrive: [1.25, (o, k, s) => { o.sq += .62 * cos(s * 14) * exp(-s * 4.2); o.glow += 1.2 * (1 - k); o.wide += .8 * (1 - k); }]
  };
  const HABITS = { o: ['look', 'tiltHead', 'ringSpin', 'orbitGaze', 'ringHat', 'hop', 'wink', 'stretch', 'peek'], claude: ['look', 'tiltHead', 'flare', 'sway', 'sneeze', 'hop', 'wink', 'nod', 'stretch'], chatgpt: ['look', 'ripple', 'split', 'bubble', 'tiltHead', 'twirl', 'stretch', 'peek'], grok: ['snap', 'jolt', 'flip', 'look', 'wink', 'twirl', 'tiltHead', 'hop'] };
  const POKES = { o: ['boing', 'giggle', 'ringSpin', 'startle', 'twirl'], claude: ['boing', 'giggle', 'flare', 'startle', 'hop'], chatgpt: ['boing', 'split', 'giggle', 'ripple', 'startle'], grok: ['boing', 'flip', 'jolt', 'giggle', 'startle'] };
  const INTRO = { o: 'ringHat', claude: 'flare', chatgpt: 'ripple', grok: 'flip' };

  class Spring { constructor(v, k, d) { this.v = v; this.k = k; this.d = d; this.s = 0; } to(x, dt) { const n = Math.ceil(dt / .008), h = dt / n; for (let i = 0; i < n; i++) { this.s += ((x - this.v) * this.k - this.s * this.d) * h; this.v += this.s * h; } return this.v; } }
  const S = (v = 0, k = 170, d = 17) => new Spring(v, k, d);
  let env = { day: false, light: [.4, .3, .9], level: 0, calm: false, gaze: [0, 0], touch: -9, busy: 0, dirty: true };
  class Rig {
    constructor(bot) { this.bot = bot; this.to = null; this.m = 0; this.t = random() * 50; this.spin = random() * 6; this.mood = 'idle'; this.clips = []; this.next = .8 + random() * 5; this.blink = 1 + random() * 3; this.bt = 9; this.g = [0, 0]; this.gt = 1; this.pokes = []; this.drag = null; this.idle = 0; this.sp = { x: S(0, 210, 15), y: S(0, 210, 15), sq: S(0, 420, 15), yaw: S(0, 150, 17), pitch: S(0, 150, 16), roll: S(0, 170, 14), ex: S(0, 260, 26), ey: S(0, 260, 26), lidL: S(1, 900, 52), lidR: S(1, 900, 52), wide: S(0, 260, 22), mouth: S(0, 500, 34), smile: S(0, 200, 22), fx: S(0, 160, 15), drops: S(0, 120, 16), glow: S(0, 120, 18), tilt: S(0, 130, 13), ring: S(bot === 'o' ? 1 : 0, 130, 15), scale: S(1, 220, 18) }; }
    play(name, over = true) { if (!CLIPS[name]) return; if (over) this.clips = []; this.clips.push({ name, s: 0 }); this.idle = 0; }
    poke() { const n = env.now; this.pokes = this.pokes.filter((x) => n - x < 2.6); this.pokes.push(n); this.idle = 0; if (this.pokes.length > 5) { this.pokes = []; this.play('dizzy'); return 'dizzy'; } const a = POKES[this.bot].filter((x) => x !== this.lastPoke); this.play(this.lastPoke = this.pokes.length === 1 && random() < .5 ? 'boing' : pickOne(a)); return this.lastPoke; }
    morph(id, done) { if (this.to || id === this.bot) { done && done(); return; } this.to = id; this.m = 0; this.ms = 0; this.done = done; this.clips = []; }
    setMood(x) { if (x === this.mood) return; const was = this.mood; this.mood = x; this.idle = 0; this.next = 2.5 + random() * 4; if (x === 'done') this.play('cheer'); else if (x === 'wait') this.play('startle'); else if (x === 'sad') this.play('sad'); else if (x === 'listen' && was === 'idle') this.play('nod'); }
    step(dt) {
      this.t += dt; this.idle += dt; const o = { x: 0, y: 0, sq: 0, yaw: 0, pitch: 0, roll: 0, ex: null, ey: null, lid: 1, lidR: 1, happy: 0, wide: 0, squint: 0, mouth: 0, smile: 0, fx: 0, drops: 0, glow: 0, tilt: 0, spin: 1, scale: 1, dizzy: 0, turn: 0, flip: 0 }, s = this.t, M = this.mood;
      o.sq += .035 * sin(s * 1.7); o.y += .02 * sin(s * 1.15); o.roll += .025 * sin(s * .8);
      if (M === 'think') { o.ex = .75 * sin(s * .9); o.ey = .85; o.roll += .13 * sin(s * 1.4); o.spin += 3.5; o.fx += .28 + .2 * sin(s * 3); o.glow += .35 + .3 * sin(s * 3.2); o.squint += .12; }
      else if (M === 'work') { o.y += .055 * abs(sin(s * 4.4)); o.sq += .11 * sin(s * 8.8); o.ex = .55 * sin(s * 2.6); o.ey = -.45; o.squint += .42; o.spin += 6; o.fx += .45 + .3 * sin(s * 6); o.glow += .6; }
      else if (M === 'listen') { o.pitch += .1; o.wide += .55; o.roll += .1 * sin(s * 1.6); o.sq += env.level * .3; o.scale *= 1 + env.level * .05; o.glow += env.level; }
      else if (M === 'speak') { const l = max(0, .5 + .5 * sin(s * 13.1) * sin(s * 7.3) + .25 * sin(s * 21)); o.mouth += .16 + .75 * l * (sin(s * 1.9) > -.8 ? 1 : .1); o.smile += .35; o.pitch += .09 * sin(s * 3.4); o.yaw += .16 * sin(s * 1.3); o.sq -= .07 * l; o.glow += .5 * l; }
      else if (M === 'wait') { o.y += .1 * max(0, sin(s * 4)); o.sq += .12 * sin(s * 8); o.wide += .85; o.ex = 0; o.ey = .1; }
      else if (M === 'done') { o.smile += .7; o.happy = sin(s * .9) > -.2 ? 1 : 0; }
      else if (M === 'sad') { o.ey = -.6; o.smile -= .5; o.squint += .25; o.pitch += .1; }
      else if (M === 'sleep') { o.lid = .04; o.sq += .12 + .09 * sin(s * 1.1); o.pitch += .2; o.roll += .1; o.spin = .25; o.mouth += .1 + .1 * sin(s * 1.1); }
      if (M === 'idle' || M === 'done') { this.next -= dt; if (this.next <= 0 && !this.clips.length && !env.calm) { this.next = 3.5 + random() * 7; this.play(this.lastHabit = pickOne(HABITS[this.bot].filter((x) => x !== this.lastHabit))); } }
      if (o.ex === null) { this.gt -= dt; if (env.now - env.touch < 2.2) this.g = env.gaze; else if (this.gt <= 0) { this.gt = .7 + random() * 2.4; this.g = random() < .45 ? [0, 0] : [random() * 1.8 - .9, random() * 1.1 - .45]; } o.ex = this.g[0]; o.ey = this.g[1]; o.yaw += this.g[0] * .24; o.pitch -= this.g[1] * .13; }
      for (const c of this.clips) { c.s += dt; const [d, f] = CLIPS[c.name]; f(o, min(1, c.s / d), c.s, this); } this.clips = this.clips.filter((c) => c.s < CLIPS[c.name][0]);
      this.blink -= dt; if (this.blink <= 0) { this.blink = random() < .2 ? .28 : 1.6 + random() * 3.6; this.bt = 0; } this.bt += dt; if (this.bt < .13 && M !== 'sleep') o.lid *= .03;
      if (this.drag) { o.x += this.drag[0]; o.y += this.drag[1]; const l = Math.hypot(...this.drag); o.roll -= this.drag[0] * .7; o.sq -= min(.5, l * .55); o.wide += .7; o.mouth += min(.6, l * .7); }
      if (this.to) { this.ms += dt; const T = env.calm ? .3 : 1.2, k = min(1, this.ms / T); this.m = sm(.16, .86, k); const w = 4 * this.m * (1 - this.m); o.sq += k < .2 ? .75 * bell(k / .4) : -.45 * w; o.turn += sm(.05, .95, k) * 2 * PI; o.drops += w * .85; o.spin += 24 * bell(k); o.glow += w * 1.4; o.scale *= 1 - .14 * w; this.ringTo = this.bot === 'o' ? 1 - sm(.05, .5, k) : this.to === 'o' ? sm(.55, 1, k) : 0; if (k >= 1) { this.bot = this.to; this.to = null; this.m = 0; o.turn = 0; const d = this.done; this.done = null; this.play('arrive'); setTimeout(() => { if (this.mood === 'idle') this.play(INTRO[this.bot]); }, 900); d && d(); } }
      else this.ringTo = this.bot === 'o' ? 1 : 0;
      const p = this.sp, greet = this.clips.some((c) => c.name === 'greet');
      // weight: the body leans into sideways motion and stretches along fast vertical motion
      if (!greet) { o.roll -= max(-.3, min(.3, p.x.s * .09)); o.sq -= max(-.05, min(.3, abs(p.y.s) * .075)); }
      if (greet) { p.x.v = o.x; p.y.v = o.y; p.scale.v = o.scale; p.x.s = p.y.s = p.scale.s = 0; }
      p.yaw.to(o.yaw, dt); p.roll.to(o.roll, dt); this.turn = o.turn; this.flip = o.flip;
      p.x.to(o.x, dt); p.y.to(o.y, dt); p.sq.to(max(-.75, min(.8, o.sq)), dt); p.pitch.to(o.pitch, dt); p.ex.to(o.ex, dt); p.ey.to(o.ey, dt); p.lidL.to(o.lid * (1 - .55 * min(1, o.squint)), dt); p.lidR.to(o.lid * o.lidR * (1 - .55 * min(1, o.squint)), dt); p.scale.to(o.scale, dt);
      for (const k of ['wide', 'mouth', 'smile', 'fx', 'drops', 'glow', 'tilt']) p[k].to(o[k], dt); p.ring.to(this.ringTo, dt); this.spin += dt * o.spin * .55; const face = o.happy + 2 * o.dizzy; if (face !== this.face) { this.face = face; this.bt = 0; } if (this.bt >= .07 || this.happy === undefined) { this.happy = o.happy; this.dizzy = o.dizzy; } // expressions change behind a blink
    }
    uniforms(g, U, vp, small) {
      const p = this.sp, i = (x) => IDS.indexOf(x), yaw = p.yaw.v + (this.turn || 0), roll = p.roll.v + (this.flip || 0), cy = cos(yaw), sy = sin(yaw), cx = cos(p.pitch.v), sx = sin(p.pitch.v), cz = cos(roll), sz = sin(roll);
      // R = Rz * Rx * Ry, column major
      const R = [cz * cy - sz * sx * sy, sz * cy + cz * sx * sy, -cx * sy, -sz * cx, cz * cx, sx, cz * sy + sz * sx * cy, sz * sy - cz * sx * cy, cx * cy]; g.uniformMatrix3fv(U.R, false, R);
      g.uniform4f(U.vp, ...vp); g.uniform2f(U.pos, p.x.v, p.y.v); g.uniform2f(U.gaze, max(-1.1, min(1.1, p.ex.v)), max(-1.1, min(1.1, p.ey.v))); g.uniform2f(U.lid, max(0, p.lidL.v), max(0, p.lidR.v)); g.uniform2f(U.mouth, max(0, min(1.2, p.mouth.v)), max(-1, min(1.2, p.smile.v)) * (small ? .6 : 1)); g.uniform3f(U.lc, ...env.light);
      const f = { t: this.t % 1000, ia: i(this.bot), ib: i(this.to || this.bot), m: this.m, sq: p.sq.v, scl: max(.05, p.scale.v) * (1 + (small ? .24 : .14) * (1 - min(1, max(0, p.ring.v))) + (small ? .08 : 0)), happy: this.happy, wide: max(0, p.wide.v), fx: max(-.2, min(1.8, p.fx.v)), spin: this.spin % (PI * 200), tilt: p.tilt.v, drops: max(0, p.drops.v), ring: max(0, min(1.1, p.ring.v)), day: env.day ? 1 : 0, px: 2.24 / vp[2], dizzy: this.dizzy, glow: max(0, p.glow.v) };
      for (const k in f) g.uniform1f(U[k], f[k]);
      const T = f.t, A = [], D = [], ca = cos(-.4 + f.tilt), sa = sin(-.4 + f.tilt), cb = cos(-.32 - f.tilt * .5), sb = sin(-.32 - f.tilt * .5);
      for (let n = 0; n < 3; n++) { const a = f.spin * .35 + n * 2.0944, k = .25 * (1 + .45 * f.fx); A.push(k * cos(a), k * sin(a), .09 * sin(a * 2 + T), .37 + .018 * sin(T * 1.9 + n * 2) - .03 * f.fx); }
      for (let n = 0; n < 4; n++) { const k = n * 1.571 + T * 2.6, w = .42 + .5 * f.drops; D.push(cos(k) * w, sin(k * 1.13 + .6) * w, .55 * sin(k * .9) * w); }
      const Q = [ca, -cb * sa, sb * sa, sa, cb * ca, -sb * ca, 0, sb, cb], rr = .95 * (.25 + .75 * f.ring) * (1 - .38 * f.tilt), c = [cos(f.spin * 2) * rr, f.tilt * .62, sin(f.spin * 2) * rr], h = [1 - f.sq * .3, 1 + f.sq * .42, 1 - f.sq * .3], l = [0, 1, 2].map((n) => (Q[n * 3] * c[0] + Q[n * 3 + 1] * c[1] + Q[n * 3 + 2] * c[2]) / h[n]);
      g.uniform4fv(U.lobe, A); g.uniform3fv(U.drop, D); g.uniform3f(U.wob, T * 2.3 % (2 * PI), .07 * sin(T * 4.1), .06 * sin(T * 1.9)); g.uniformMatrix3fv(U.Q, false, Q); g.uniform3f(U.star, ...[0, 1, 2].map((n) => (R[n] * l[0] + R[n + 3] * l[1] + R[n + 6] * l[2]) * f.scl));
    }
  }

  /* ---------- drawing ---------- */
  const rigs = new WeakMap(), rig = (c) => { let r = rigs.get(c); const b = IDS.includes(c.dataset.bot) ? c.dataset.bot : 'o'; if (!r) rigs.set(c, r = new Rig(b)); if (c._bot !== b) { if (c._bot && r.bot !== b) { if (c.dataset.liquid) r.morph(b); else { r.bot = b; r.to = null; r.m = 0; r.sp.ring.v = b === 'o' ? 1 : 0; r.play('arrive'); } } c._bot = b; } const m = c.dataset.mood || 'idle'; if (m !== r.mood) r.setMood(m); return r; };
  let gl, prog, U, cv, root, raf, last = 0, frame = 0, SIZE = 1024, tall = 256, quality = 1, list = [], stale = 0;
  const compile = () => {
    const mk = (k, s) => { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); return h; };
    prog = gl.createProgram(); gl.attachShader(prog, mk(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(prog, mk(gl.FRAGMENT_SHADER, FRAG)); gl.bindAttribLocation(prog, 0, 'a'); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    U = {}; for (let i = 0, n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i < n; i++) { const q = gl.getActiveUniform(prog, i).name; U[q.replace('[0]', '')] = gl.getUniformLocation(prog, q); }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.useProgram(prog); gl.enable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0);
  };
  // Watches real frame times. Only gives up sharpness if doing so actually buys speed (a phone in Low Power Mode is capped at 30 and gains nothing).
  const seen = []; let trial = null, hold = 0;
  function pace(raw, now) {
    if (raw > .2) { seen.length = 0; return; } seen.push(raw); if (seen.length < 50) return;
    const a = seen.splice(0).sort((x, y) => x - y), mid = a[25], cost = a.reduce((x, y) => x + y, 0) / 50, bad = mid > .021 || a[42] > mid * 1.6;
    if (trial) { const won = cost < trial.cost * .9; if (!won) { quality = trial.q; hold = now + 30000; } trial = null; if (!won) return; }
    if (now < hold) return; if (bad && quality > .56) { trial = { cost, q: quality }; quality = max(.55, quality - (quality > .9 ? .28 : .17)); } else if (!bad && quality < 1 && mid < .018 && ++calmN > 12) { calmN = 0; quality = min(1, quality + .15); hold = now + 8000; } else if (bad) calmN = 0;
  }
  let calmN = 0;
  const shown = () => { const h = innerHeight; list = [...root.querySelectorAll('canvas[data-bot]')].filter((c) => { if (c.checkVisibility && !c.checkVisibility({ visibilityProperty: true })) return false; const b = c.getBoundingClientRect(); c._px = c.offsetWidth; return c._px > 4 && b.bottom > -20 && b.top < h + 20; }).sort((a, b) => b._px - a._px); };
  function tick(now) {
    raf = requestAnimationFrame(tick); const raw = (now - last) / 1000, dt = min(.05, raw || .016); last = now; frame++; env.now = now / 1000; pace(raw, now);
    if (env.dirty || now - stale > (now < env.busy ? 100 : 400)) { stale = now; env.dirty = false; shown(); }
    if (!list.length || !gl || gl.isContextLost()) return;
    const dpr = min(3, devicePixelRatio || 1), jobs = [], want = (c) => max(48, Math.round(min(c._px > 130 ? 640 : 250, c._px * dpr * (c._px > 130 ? .94 * quality : quality)))); let x = 0, y = 0, row = 0, load = 0, idx = 0;
    for (const c of list) if (c._px <= 130) load += want(c) ** 2;
    const every = max(now < env.busy ? 2 : 1, Math.ceil(load / (560000 * quality))); // big crowds take turns; a handful all move every frame
    for (const c of list) {
      if (!c.isConnected) continue; const r = rig(c), hero = c._px > 130; r.acc = (r.acc || 0) + dt; if (env.calm ? frame % 12 : !hero && c.dataset.on && (frame + idx++) % every) continue;
      r.step(env.calm ? 1e-3 + min(.05, r.acc) * .25 : min(.066, r.acc)); r.acc = 0;
      const n = want(c); if (x + n > SIZE) { x = 0; y += row; row = 0; } if (y + n > 1024) break; jobs.push([c, r, x, y, n]); x += n; row = max(row, n);
    }
    if (!jobs.length) return; const need = Math.ceil((y + row) / 128) * 128; if (need > tall) { cv.height = tall = need; } // the sheet they are drawn on is only as tall as today's cast
    for (const [, r, a, b, n] of jobs) { gl.viewport(a, b, n, n); gl.scissor(a, b, n, n); gl.clear(gl.COLOR_BUFFER_BIT); r.uniforms(gl, U, [a, b, n, n], n < 200); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    const shot = cv.transferToImageBitmap ? cv.transferToImageBitmap() : cv; // one hand-off for the whole cast instead of one per character
    for (const [c, , a, b, n] of jobs) { if (c.width !== n) c.width = c.height = n; const k = c._ctx ||= c.getContext('2d'); k.globalCompositeOperation = 'copy'; k.drawImage(shot, a, tall - b - n, n, n, 0, 0, n, n); if (!c.dataset.on) c.dataset.on = 1; }
    shot.close?.();
  }
  function start(el) {
    root = el;  const mq = matchMedia('(prefers-reduced-motion: reduce)'); env.calm = mq.matches; mq.addEventListener?.('change', () => { env.calm = mq.matches; });
    const opt = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' };
    try { cv = new OffscreenCanvas(SIZE, tall); gl = cv.getContext('webgl', opt); } catch { gl = null; } if (!gl) { cv = document.createElement('canvas'); cv.width = SIZE; cv.height = tall; gl = cv.getContext('webgl', opt); } if (!gl) return false;
    cv.addEventListener('webglcontextlost', (e) => e.preventDefault()); cv.addEventListener('webglcontextrestored', compile); compile(); raf = requestAnimationFrame(tick);
    addEventListener('pointermove', look, { passive: true }); addEventListener('pointerdown', look, { passive: true }); return true;
  }
  const look = (e) => { env.touch = performance.now() / 1000; env.gaze = [max(-1, min(1, (e.clientX / innerWidth - .5) * 2.4)), max(-1, min(1, -(e.clientY / innerHeight - .32) * 2))]; };
  // Drag any character marked data-toy: it stretches after your finger and springs back.
  function toy(c, onTap) { let s = null; c.style.touchAction = 'none'; c.addEventListener('pointerdown', (e) => { s = [e.clientX, e.clientY, 0]; c.setPointerCapture?.(e.pointerId); }); c.addEventListener('pointermove', (e) => { if (!s) return; const dx = e.clientX - s[0], dy = e.clientY - s[1]; s[2] = max(s[2], Math.hypot(dx, dy)); if (s[2] > 8) { const k = 2.2 / c._px, soft = (v) => Math.tanh(v * k * 1.1) * .55; rig(c).drag = [soft(dx), soft(-dy)]; } }); const up = (e) => { if (!s) return; const r = rig(c), d = r.drag; r.drag = null; if (s[2] <= 8 && e.type === 'pointerup') onTap ? onTap(r.poke()) : r.poke(); else if (d && Math.hypot(...d) > .34) r.play(pickOne(['giggle', 'boing'])); s = null; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); }
  window.Cast = { start, toy, rig, env, IDS, clips: Object.keys(CLIPS), play: (c, n) => rig(c).play(n), poke: (c) => rig(c).poke(), morph: (c, id, f) => { const r = rig(c); c.dataset.bot = id; c._bot = id; r.morph(id, f); }, _q: () => quality, _test: { Rig, FRAG, env, CLIPS } };
})();

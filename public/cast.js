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
    yawn: [3, (o, k) => { const b = bell(k); o.mouth += 1.1 * bell((k - .12) / .6); o.lid *= 1 - .92 * sm(.05, .3, k) * (1 - sm(.66, .82, k)); o.sq -= .32 * bell((k - .1) / .6); o.pitch -= .24 * b; o.roll += .1 * b; if (k > .72) o.sq += .22 * bell((k - .72) / .28); }],
    dance: [3.2, (o, k, s) => { const b = sm(0, .12, k) * (1 - sm(.86, 1, k)), q = s * 6.4; o.x += .17 * sin(q) * b; o.roll -= .3 * sin(q) * b; o.y += .11 * abs(sin(q)) * b; o.sq += .2 * cos(q * 2) * b; o.yaw += .35 * sin(q) * b; o.happy = k > .08 && k < .9 ? 1 : 0; o.smile += b; }],
    fly: [4.2, (o, k, s) => { const b = sm(0, .1, k) * (1 - sm(.86, .96, k)), x = sin(s * 2.1), y = .35 + .55 * sin(s * 3.3 + 1); o.ex = x * b; o.ey = y * b; o.yaw += .42 * x * b; o.pitch -= .22 * y * b; o.wide += .35 * b; if (k > .8) { const j = bell((k - .8) / .16); o.sq += .4 * j; o.mouth += .7 * j; } }],
    melt: [2.7, (o, k, s) => { const d = sm(0, .32, k) * (1 - sm(.52, .62, k)); o.sq += 1.05 * d; o.y -= .24 * d; o.lid *= 1 - .6 * d; o.smile += .5 * d; if (k > .56) { const u = (k - .56) * 2.7; o.sq -= .62 * cos(u * 15) * exp(-u * 4.6); o.y += .22 * bell((k - .56) / .22); o.wide += .6 * (1 - k); } }],
    shiver: [1.5, (o, k, s) => { const b = bell(k); o.x += .022 * sin(s * 62) * b; o.sq += .14 * b; o.squint += .5 * b; o.fx += .5 * b; }],
    loop: [1.9, (o, k) => { const a = sm(.12, .8, k) * 2 * PI, b = bell((k - .06) / .8); o.x += .3 * sin(a) * b; o.y += .2 * (1 - cos(a)) * b; o.roll -= .6 * sin(a) * b; o.sq += k < .14 ? .5 * bell(k / .14) : k > .82 ? .4 * bell((k - .82) / .18) : -.18 * b; o.smile += .8 * b; o.spin += 8 * b; }],
    double: [1.6, (o, k) => { const h = (c, d, a) => { const j = bell((k - c) / d); o.y += a * j; o.sq -= .28 * j; }; h(.1, .32, .2); h(.48, .36, .38); o.sq += .42 * bell(k / .12) + .4 * bell((k - .4) / .1) + .42 * bell((k - .83) / .17); o.smile += .8; o.happy = k > .46 && k < .86 ? 1 : 0; }],
    arrive: [1.25, (o, k, s) => { o.sq += .62 * cos(s * 14) * exp(-s * 4.2); o.glow += 1.2 * (1 - k); o.wide += .8 * (1 - k); }]
  };
  const HABITS = { o: ['look', 'tiltHead', 'ringSpin', 'orbitGaze', 'ringHat', 'double', 'wink', 'yawn', 'peek', 'dance', 'fly', 'loop', 'melt'], claude: ['look', 'tiltHead', 'flare', 'sway', 'sneeze', 'double', 'wink', 'dance', 'yawn', 'fly', 'melt', 'shiver'], chatgpt: ['look', 'ripple', 'split', 'bubble', 'tiltHead', 'twirl', 'melt', 'peek', 'dance', 'loop', 'yawn'], grok: ['snap', 'jolt', 'flip', 'look', 'wink', 'twirl', 'double', 'loop', 'dance', 'fly', 'shiver'] };
  const POKES = { o: ['boing', 'giggle', 'ringSpin', 'startle', 'twirl'], claude: ['boing', 'giggle', 'flare', 'startle', 'hop'], chatgpt: ['boing', 'split', 'giggle', 'ripple', 'startle'], grok: ['boing', 'flip', 'jolt', 'giggle', 'startle'] };
  const INTRO = { o: 'ringHat', claude: 'flare', chatgpt: 'ripple', grok: 'flip' };

  class Spring { constructor(v, k, d) { this.v = v; this.k = k; this.d = d; this.s = 0; } to(x, dt) { const n = Math.ceil(dt / .008), h = dt / n; for (let i = 0; i < n; i++) { this.s += ((x - this.v) * this.k - this.s * this.d) * h; this.v += this.s * h; } return this.v; } }
  const S = (v = 0, k = 170, d = 17) => new Spring(v, k, d);
  let env = { day: false, light: [.4, .3, .9], level: 0, calm: false, gaze: [0, 0], touch: -9, busy: 0, dirty: true };
  class Rig {
    constructor(bot) { this.bot = bot; this.to = null; this.m = 0; this.t = random() * 50; this.spin = random() * 6; this.mood = 'idle'; this.clips = []; this.next = .8 + random() * 5; this.blink = 1 + random() * 3; this.bt = 9; this.g = [0, 0]; this.gt = 1; this.pokes = []; this.drag = null; this.idle = 0; this.sp = { x: S(0, 210, 15), y: S(0, 210, 15), sq: S(0, 420, 15), yaw: S(0, 78, 13), pitch: S(0, 82, 13), roll: S(0, 120, 12.5), ex: S(0, 520, 40), ey: S(0, 520, 40), lidL: S(1, 900, 52), lidR: S(1, 900, 52), wide: S(0, 260, 22), mouth: S(0, 500, 34), smile: S(0, 200, 22), fx: S(0, 160, 15), drops: S(0, 120, 16), glow: S(0, 120, 18), tilt: S(0, 130, 13), ring: S(bot === 'o' ? 1 : 0, 130, 15), scale: S(1, 220, 18) }; }
    play(name, over = true) { if (!CLIPS[name]) return; if (over) this.clips = []; this.clips.push({ name, s: 0 }); this.idle = 0; }
    poke() { const n = env.now; this.pokes = this.pokes.filter((x) => n - x < 2.6); this.pokes.push(n); this.idle = 0; if (this.pokes.length > 5) { this.pokes = []; this.play('dizzy'); return 'dizzy'; } const a = POKES[this.bot].filter((x) => x !== this.lastPoke); this.play(this.lastPoke = this.pokes.length === 1 && random() < .5 ? 'boing' : pickOne(a)); return this.lastPoke; }
    morph(id, done) { if (this.to || id === this.bot) { done && done(); return; } this.to = id; this.m = 0; this.ms = 0; this.done = done; this.clips = []; }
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
      if (o.ex === null) { this.gt -= dt; if (env.now - env.touch < 2.2) this.g = env.gaze; else if (this.gt <= 0) { this.gt = .5 + random() * 1.9; if (random() < .4) this.blink = 0; this.g = random() < .45 ? [0, 0] : [random() * 1.8 - .9, random() * 1.1 - .45]; } o.ex = this.g[0]; o.ey = this.g[1]; o.yaw += this.g[0] * .34; o.pitch -= this.g[1] * .18; o.roll += this.g[0] * .04; }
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

  /* ---------- puppets: every small character ----------
     A 3D body rendered ahead of time, with eyes and a mouth as separate parts on top. Each part glides on the phone's compositor, so nothing is drawn frame by frame. */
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
    tap: film(14, 260, (k) => { const q = .07 * bell(k); return pose(0, q * 40, 0, 1 + q, 1 - q); })
  };
  const AS = { cheer: 'hop', flip: 'spin', twirl: 'spin', startle: 'hop', dizzy: 'shake', jolt: 'shake', arrive: 'pop', flare: 'boing', ripple: 'boing', split: 'boing', ringHat: 'nod', ringSpin: 'tilt', sad: 'nod', loop: 'spin', double: 'hop', yawn: 'stretch' };
  const FACES = { giggle: 'laugh', cheer: 'laugh', dance: 'happy', startle: 'wide', dizzy: 'wide', shake: 'squint', sad: 'sad', stretch: 'yawn', melt: 'squint', tilt: 'wide', peek: 'wide', peekL: 'wide', droop: 'sleepy', nod: 'plain' };
  const roll = (el, f, x) => { if (env.calm || !el.animate) return null; const F = FILMS[f]; return el.animate(F.frames, { duration: F.ms, easing: 'linear', ...x }); };
  const pups = new Set(), pupOf = new WeakMap(), PARTS = '<i class="mv"><i class="ac"><i class="bd"></i><i class="fc"><b class="ey l"></b><b class="ey r"></b><b class="mo"></b><b class="sm"></b></i></i></i>';
  class Pup {
    constructor(c) { this.c = c; this.bot = ''; this.mood = ''; this.q = []; this.left = 0; c.innerHTML = PARTS; const f = (x) => c.querySelector(x); this.mv = f('.mv'); this.ac = f('.ac'); this.bd = f('.bd'); this.fc = f('.fc'); this.l = f('.l'); this.r = f('.r'); this.mo = f('.mo'); this.sm = f('.sm'); this.lid = [1, 1]; this.wide = 0; this.gz = [0, 0]; this.mv.style.animationDelay = -(random() * 6).toFixed(2) + 's'; this.bd.style.animationDelay = -(random() * 9).toFixed(2) + 's'; }
    // eyes lead, the body follows a touch later
    gaze(x, y, ms = 300) { this.gz = [x, y]; this.fc.style.transitionDuration = ms + 'ms'; this.fc.style.transform = `translate(${fx2(x * .11)}em,${fx2(-y * .085)}em) scale(${fx2(1 - abs(x) * .13)},${fx2(1 - abs(y) * .07)})`; }
    eyes() { const w = this.wide, f = (e, v, r) => { e.style.transform = `rotate(${r}deg) scale(${fx2(1 + w * .1)},${fx2(max(.09, v) * (1 + w * .24))})`; }, a = this.bot === 'grok' ? 10 : 0; f(this.l, this.lid[0], a); f(this.r, this.lid[1], -a); }
    lids(a, b = a) { this.lid = [a, b]; this.eyes(); }
    mouth(v, w = 1) { this.mo.style.transform = v > .02 ? `scale(${fx2(w * (.6 + v * .5))},${fx2(v)})` : 'scale(0)'; }
    look(n) { const h = n === 'happy' || n === 'laugh'; this.mv.classList.toggle('hp', h); this.sm.style.transform = n === 'happy' ? 'none' : 'scale(0)'; this.wide = n === 'wide' ? 1 : 0; this.mouth({ laugh: .8, yawn: 1.15, wide: .22, sleepy: .16 }[n] || 0, n === 'laugh' ? 1.5 : 1); this.lids({ squint: .5, sad: .7, sleepy: .16, yawn: .1 }[n] ?? 1); }
    do(...q) { this.q = q; this.left = 0; this.next(); }
    next() { if (!this.q.length) this.think(); const [f, ms] = this.q.shift(); this.left = ms; f?.(); }
    blink(to = 1) { return [[() => this.lids(.06), 95], [() => this.lids(to), 90]]; }
    think() {
      const R = random, q = this.q, M = this.mood, hold = (a, b) => a + R() * (b - a), g = (x, y, t) => () => this.gaze(x, y, t);
      if (M === 'think') { const s = R() < .5 ? -1 : 1; q.push([() => { this.lids(.8); this.gaze(s * .75, .95, 520); }, hold(700, 1400)]); if (R() < .5) q.push(...this.blink(.8)); }
      else if (M === 'work') { q.push([() => { this.lids(.66); this.gaze(hold(-.8, .8), -.75, 170); }, hold(190, 460)]); if (R() < .14) q.push(...this.blink(.66)); }
      else if (M === 'speak') { q.push([() => this.mouth(hold(.35, 1.05), hold(.8, 1.3)), hold(75, 130)], [() => this.mouth(hold(.05, .4)), hold(60, 110)]); if (R() < .1) q.push([g(hold(-.5, .5), hold(-.1, .3)), 60], ...this.blink()); }
      else if (M === 'listen') { q.push([() => { this.wide = .8; this.lids(1); this.gaze(hold(-.2, .2), .15, 420); }, hold(900, 2200)], ...this.blink()); }
      else if (M === 'wait') { q.push([() => { this.wide = 1; this.lids(1); this.gaze(0, .1, 260); }, hold(900, 1600)], ...this.blink()); if (R() < .4) q.push([g(hold(-.9, .9), 0), 420]); }
      else if (M === 'done') q.push([() => { this.look('happy'); this.gaze(0, .1); }, hold(1500, 2400)], [() => this.look('plain'), hold(900, 1700)], ...this.blink());
      else if (M === 'sad') q.push([() => { this.look('sad'); this.gaze(hold(-.4, .4), -.9, 700); }, hold(1500, 2600)], ...this.blink(.7));
      else if (M === 'sleep') q.push([() => { this.lids(.06); this.gaze(.1, -.5, 1400); this.mouth(.26); }, 2200], [() => this.mouth(.1), 2200]);
      else { const n = this.near(); if (R() < .42) q.push([g(0, 0, 340), 30]); else q.push([g(hold(-1, 1), hold(-.55, .75), 260), 30]); if (R() < .4) q.push(...this.blink()); if (R() < .1) q.push(...this.blink()); q.push([null, n ? hold(650, 2300) : hold(2200, 6000)]); }
    }
    near() { return !!this.c.closest('.team,#bar,#who,.dec'); }
    on() { const h = this.host ||= this.c.closest('.v,.tray,#deck,#sheet,#isleP') || root; return h === root || h.classList.contains('on'); }
    act(name, face) { const f = FILMS[name] ? name : AS[name] || 'boing', ms = FILMS[f].ms; roll(this.ac, f); this.do([() => this.look(face || FACES[name] || 'happy'), ms * .8], [() => { this.look('plain'); this.lids(.06); }, 90], [() => this.lids(1), 300]); }
    sync() { const d = this.c.dataset, b = IDS.includes(d.bot) ? d.bot : 'o', m = d.mood || 'idle'; if (b !== this.bot) { const was = this.bot; this.bot = b; if (was && d.liquid && this.on()) { roll(this.ac, 'swap'); setTimeout(() => { this.mv.dataset.b = b; this.eyes(); this.do([() => this.look('happy'), 700], [() => this.look('plain'), 200]); }, 140); } else { this.mv.dataset.b = b; this.eyes(); } } if (m !== this.mood) { const first = !this.mood; this.mood = this.mv.dataset.m = m; this.look('plain'); this.do(); if (!first && this.on()) { if (m === 'done') this.act('cheer'); else if (m === 'wait') roll(this.ac, 'hop'); else if (m === 'listen') roll(this.ac, 'nod'); } } }
  }
  // The three on the home screen notice each other, and the big one.
  let nextSkit = 5000; const team = () => [...pups].filter((p) => p.c.isConnected && p.c.closest('.team') && p.on()), later = (ms, f) => setTimeout(f, ms), free = (t) => t.length > 1 && t.every((p) => p.mood === 'idle' || p.mood === 'sleep');
  const SKITS = [
    (t) => t.forEach((p, i) => later(i * 140, () => p.act('hop', 'laugh'))),
    (t) => { const [a, b, c] = t; a.do([() => { a.gaze(1, .1); a.lids(1); }, 1900]); later(260, () => b.do([() => b.gaze(-1, .1), 900])); later(1000, () => b.act('giggle')); later(1250, () => c && c.act('peekL')); },
    (t) => { t.forEach((p) => p.do([() => { p.wide = .6; p.lids(1); p.gaze((t.indexOf(p) - 1) * -.6, 1); }, 2300])); later(420, () => play(star, pickOne(['double', 'loop', 'dance', 'ringHat']))); later(2300, () => t.forEach((p, i) => later(i * 90, () => p.act('boing')))); },
    (t) => { const i = Math.floor(random() * t.length); t[i].act('spin'); later(760, () => t.forEach((p, j) => j !== i && later(abs(j - i) * 160, () => p.act('spin')))); },
    (t) => { const [a, b] = t; a.act('droop'); later(1500, () => { b.gaze(-1, 0); roll(b.ac, 'peekL'); }); later(1800, () => a.act('startle', 'wide')); },
    (t) => { t.forEach((p, i) => later(i * 60, () => p.act('dance'))); later(80, () => play(star, 'dance')); },
    (t) => pickOne(t).act(pickOne(['stretch', 'melt', 'peek', 'dance']))
  ]; let lastSkit;
  const skits = (dt) => { nextSkit -= dt; if (nextSkit > 0) return; nextSkit = 5200 + random() * 5200; if (env.calm || flying || env.now - env.touch < 2.5) return; const t = team(); if (!free(t)) return; const f = pickOne(SKITS.filter((x) => x !== lastSkit)); (lastSkit = f)(t); };
  let lastPup = 0; const flip = () => { const n = performance.now(), dt = min(200, n - lastPup); lastPup = n; if (document.hidden) return; for (const p of pups) { if (!p.c.isConnected) { pups.delete(p); continue; } if (!p.on()) continue; p.left -= dt; if (p.left <= 0) p.next(); } if (n - lastSk > 250) { skits(n - lastSk); lastSk = n; } }; let lastSk = 0;

  /* ---------- the star: one live 3D character, drawn straight onto the screen ---------- */
  const rigs = new WeakMap(), rig = (c) => { let r = rigs.get(c); if (!r) { const b = IDS.includes(c.dataset.bot) ? c.dataset.bot : 'o'; rigs.set(c, r = new Rig(b)); r.t = REST.t; r.spin = REST.spin; r.next = 4; r.gt = .8; c._bot = b; } return r; };
  const follow = (c, r) => { const b = c.dataset.bot, m = c.dataset.mood || 'idle'; if (c._bot !== b) { if (r.bot !== b) { if (full && c.dataset.liquid) { r.to = r.to && r.to !== b ? null : r.to; r.morph(b); } else { r.bot = b; r.to = null; r.m = 0; r.sp.ring.v = b === 'o' ? 1 : 0; r.play('arrive'); } } c._bot = b; } if (m !== r.mood) r.setMood(m); };
  let gl, cv, star = null, starHost = null, lean = null, full = null, job = null, last = 0, live = false, N = 0, lost = false;
  const make = (src) => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [gl.FRAGMENT_SHADER, src]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); } gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); return { p, at: performance.now(), ext: gl.getExtension('KHR_parallel_shader_compile') }; };
  const done = (j) => { if (j.ext ? !gl.getProgramParameter(j.p, j.ext.COMPLETION_STATUS_KHR) : performance.now() - j.at < 40) return null; if (!gl.getProgramParameter(j.p, gl.LINK_STATUS)) { console.warn('character shader', gl.getProgramInfoLog(j.p)); return false; } const U = {}; for (let i = 0, n = gl.getProgramParameter(j.p, gl.ACTIVE_UNIFORMS); i < n; i++) { const q = gl.getActiveUniform(j.p, i).name; U[q.replace('[0]', '')] = gl.getUniformLocation(j.p, q); } return { p: j.p, U }; };
  // O alone needs a fraction of the full shader, so he is ready almost at once. The rest is prepared quietly after he has landed.
  const LEAN = FRAG.replace(/ if\(id<1\.5\)\{float up[\s\S]*?return d;\}\nvec3 loc/, 'return 9.;}\nvec3 loc').replace(/float d=m<=0\.\?[\s\S]*?w=4\.\*m\*\(1\.-m\);\n[\s\S]*? return d;\}/, 'return shp(0.,p);}');
  const build = () => { lean = full = null; live = false; gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.clearColor(0, 0, 0, 0); job = { kind: 'lean', ...make(LEAN) }; };
  const solo = (on) => { if (live === on || !star) return; live = on; cv.style.opacity = on ? 1 : 0; star.style.opacity = on ? 0 : 1; };
  let flying = null, rested = 0;
  function tick(now) {
    requestAnimationFrame(tick); const raw = (now - last) / 1000, dt = min(.05, raw || .016); last = now; env.now = now / 1000; if (!gl || lost) return;
    if (job && !(job.kind === 'full' && flying)) { const r = done(job); if (r !== null) { if (r) { if (job.kind === 'lean') lean = r; else full = r; gl.useProgram(r.p); gl.viewport(0, 0, 1, 1); rig0().uniforms(gl, r.U, [0, 0, 1, 1], false); gl.drawArrays(gl.TRIANGLES, 0, 3); } job = null; } return; }
    if (!full && !job && booted && !flying && now - rested > 1500) { job = { kind: 'full', ...make(FRAG) }; return; }
    if (!star || flying || document.hidden || !(starHost ||= star.closest('.v,#gate')).matches('.on,#gate')) return; const r = rig(star); follow(star, r); const P = full || (r.bot === 'o' && !r.to ? lean : null); if (!P) return solo(false);
    pace(raw, now);
    r.step(env.calm ? dt * .25 : dt); if (P.p !== cv._p) { gl.useProgram(P.p); cv._p = P.p; } gl.viewport(0, 0, N, N); gl.clear(gl.COLOR_BUFFER_BIT); r.uniforms(gl, P.U, [0, 0, N, N], false); gl.drawArrays(gl.TRIANGLES, 0, 3); solo(true);
  }
  const STEPS = [340, 430, 540, 660]; let level = 2, seen = [], wait = 0, tried = false;
  const pace = (raw, now) => { if (raw > .15 || now < wait) { seen.length = 0; return; } seen.push(raw); if (seen.length < 50) return; const a = seen.sort((x, y) => x - y), mid = a[25], high = a[44]; seen = []; wait = now + 1200; const to = high < .0185 ? level + 1 : mid > .0205 && !tried ? level - 1 : level; if (to > 3 || to < 0 || to === level) return; if (to > level) { if (climbed > 1) return; climbed++; } else if (level === 1) tried = true; level = to; size(); }; let climbed = 0;
  let r0; const rig0 = () => r0 ||= new Rig('o');
  const size = () => { if (!star || !cv) return; star._px = star.offsetWidth || 260; const n = Math.round(min(STEPS[level], star._px * min(2.5, devicePixelRatio || 1))); if (n !== N) { N = n; cv.width = cv.height = n; } };
  // Called after every screen update: hands new puppets their face before the frame is shown, and moves the live character to whichever big spot is open.
  function scan() {
    let best = null; for (const c of root.querySelectorAll('[data-bot]')) { if (c.dataset.toy) { const h = c.closest('.v'); if (!h || h.classList.contains('on')) best = c; still(c); } else { let p = pupOf.get(c); if (!p) { pupOf.set(c, p = new Pup(c)); pups.add(p); } p.sync(); } }
    if (best && best !== star) { if (star) star.style.opacity = 1; star = best; starHost = null; live = false; if (cv) { cv.style.opacity = 0; star.after(cv); size(); } }
  }
  const still = (c) => { const k = c.dataset.bot + '-' + theme(); if (c._still === k) return; const s = sheet(k); if (!s.ok) { s.wait.then(() => s.ok && c.dataset.bot + '-' + theme() === k && still(c)); return; } c._still = k; c.width = c.height = 640; c.getContext('2d').drawImage(s.im, 0, 0); };
  // The entrance. A still of O rides a real spring path that the compositor plays by itself; the live character takes over the moment he lands, in the same pose.
  const FLY = film(64, 1500, (k, s) => { const a = 1 - spring(s, 6.4, .66), b = 1 - spring(s, 5, .74), c = spring(s, 6, .58), d = 1 - spring(s, 5.2, .82); return `translate(${(-62 * a).toFixed(2)}vw,${(-46 * b).toFixed(2)}vh) rotate(${(-250 * d).toFixed(1)}deg) scale(${(.14 + .86 * c).toFixed(3)})`; });
  FLY.frames[64] = { transform: 'none' };
  async function greet(c) {
    const box = c.parentElement, s = sheet('o-' + theme()); flying = true; box.style.visibility = 'hidden'; await Promise.race([s.wait.then(() => s.im.decode?.()).catch(() => {}), new Promise((r) => setTimeout(r, 2500))]); still(c); solo(false); if (cv) cv.style.opacity = 0; c.style.opacity = 1;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); box.style.visibility = ''; booted = true; const end = () => { flying = null; rested = performance.now(); box.classList.add('alive'); if (rigs.has(c)) rigs.delete(c); rig(c).clips = []; setTimeout(() => { if (star === c) rig(c).play('ringHat'); }, 160); };
    if (env.calm || !box.animate) return end(); const a = box.animate(FLY.frames, { duration: FLY.ms, easing: 'linear' }); a.onfinish = a.oncancel = end;
  }
  function start(el) {
    root = el; const st = document.createElement('style'), art = (n) => (window.ART || {})[n] || n + '.webp'; st.textContent = `.day .bd{background-image:url(${art('bodies-day')})}.night .bd{background-image:url(${art('bodies-night')})}`; document.head.append(st); const mq = matchMedia('(prefers-reduced-motion: reduce)'); env.calm = mq.matches; mq.addEventListener?.('change', () => { env.calm = mq.matches; }); sheet('bodies-' + theme()); sheet('o-' + theme()); setInterval(flip, 40);
    cv = document.createElement('canvas'); cv.className = 'star'; cv.dataset.own = 1; cv.setAttribute('aria-hidden', 'true'); gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (gl) { cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; solo(false); }); cv.addEventListener('webglcontextrestored', () => { lost = false; cv._p = null; build(); }); build(); } else cv = null;
    requestAnimationFrame(tick); setTimeout(() => { booted = true; }, 6000); addEventListener('resize', size); let moved = 0; const follow2 = (e) => { look(e); const n = performance.now(); if (n - moved < 60) return; moved = n; for (const p of pups) if (['idle', 'listen', 'wait'].includes(p.mood) && p.near() && p.on()) { const b = p.c.getBoundingClientRect(), x = e.clientX - b.x - b.width / 2, y = e.clientY - b.y - b.height / 2, l = Math.hypot(x, y) || 1, k = min(1, l / 90); p.do([() => p.gaze(x / l * k, -y / l * k, 150), 900]); } };
    addEventListener('pointerdown', follow2, { passive: true }); addEventListener('pointermove', (e) => { if (e.pressure > 0 || e.pointerType === 'mouse') follow2(e); }, { passive: true }); return true;
  }
  const look = (e) => { env.touch = performance.now() / 1000; env.gaze = [max(-1, min(1, (e.clientX / innerWidth - .5) * 2.4)), max(-1, min(1, -(e.clientY / innerHeight - .32) * 2))]; };
  const play = (c, n) => { if (n === 'greet') return greet(c); const p = pupOf.get(c); if (p) return p.act(n); if (live && c === star) rig(c).play(n); else if (c && !flying) roll(c, FILMS[n] ? n : AS[n] || 'boing'); };
  // Every keystroke gets a glance from whoever is reading along.
  const typing = () => { env.touch = performance.now() / 1000; env.gaze = [.25 * sin(env.touch * 7), -.95]; for (const p of pups) { if (!p.on() || !p.near()) continue; if (p.c.closest('#bar')) { roll(p.ac, 'tap'); p.do([() => { p.wide = .5; p.lids(1); p.gaze(.3 + random() * .6, .8, 120); }, 900]); } else if (p.c.closest('.team') && p.mood === 'idle') p.do([() => p.gaze(0, -.95, 220), 1100]); } };
  const poke = (c) => { const p = pupOf.get(c); if (!p) return live && c === star ? rig(c).poke() : play(c, 'boing'); const n = performance.now(); p.hits = (p.hits || []).filter((x) => n - x < 2600); p.hits.push(n); if (p.hits.length > 5) { p.hits = []; return p.act('dizzy'); } p.act(p.last = pickOne(['boing', 'giggle', 'hop', 'spin', 'dance', 'melt'].filter((x) => x !== p.last))); };
  // Drag the big one: it stretches after your finger and springs back.
  function toy(c, onTap) { let s = null; c.style.touchAction = 'none'; c.addEventListener('pointerdown', (e) => { s = [e.clientX, e.clientY, 0]; c.setPointerCapture?.(e.pointerId); }); c.addEventListener('pointermove', (e) => { if (!s || !live) return; const dx = e.clientX - s[0], dy = e.clientY - s[1]; s[2] = max(s[2], Math.hypot(dx, dy)); if (s[2] > 8) { const k = 2.2 / (c._px || 260), soft = (v) => Math.tanh(v * k * 1.1) * .55; rig(c).drag = [soft(dx), soft(-dy)]; } }); const up = (e) => { if (!s) return; const r = rig(c), d = r.drag; r.drag = null; if (s[2] <= 8 && e.type === 'pointerup') { poke(c); onTap?.(); } else if (d && Math.hypot(...d) > .34) r.play(pickOne(['giggle', 'boing'])); s = null; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); }
  window.Cast = { start, toy, rig, env, IDS, scan, play, poke, typing, clips: Object.keys(CLIPS), _live: () => live, _full: () => !!full, _test: { Rig, FRAG, LEAN, env, CLIPS, CELL, REST, IDS } };
})();

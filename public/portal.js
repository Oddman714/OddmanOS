/* The front door: a ring of light over a slow, breathing gradient. It opens as a soft square, rounds itself into a circle, turns green when you are in,
   then flies back into the distance and becomes O. One shader draws all of it at the screen's own sharpness. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
  const FRAG = `precision highp float;uniform vec2 res,at;uniform float t,R,n,px,bg,fill,line,hit,look,melt;uniform vec3 G,fin;
float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y);}
float edge(vec2 p,float e){vec2 a=abs(p)+1e-4;float m=max(a.x,a.y);vec2 b=a/m;float f=m*pow(pow(b.x,e)+pow(b.y,e),1./e);vec2 g=pow(a/f,vec2(e-1.));return (f-1.)/max(length(g),.6);}
void main(){vec2 f=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y),uv=f/res,p=(f-at)/R;float mn=min(res.x,res.y),pulse=.5+.5*sin(t*1.25+.5*sin(t*.33)),d=edge(p,n),w=1./R;
 // the room: deep color flowing into itself
 vec2 q=(f-at)/mn;vec2 s=q+.22*sin(q.yx*2.1+vec2(t*.21,-t*.17))+.11*sin(q.yx*4.3+vec2(-t*.29,t*.25)+1.3);
 float a1=exp(-dot(s-vec2(.42+.12*sin(t*.19),-.55),s-vec2(.42+.12*sin(t*.19),-.55))*1.7),a2=exp(-dot(s-vec2(-.62,-.12+.14*cos(t*.23)),s-vec2(-.62,-.12+.14*cos(t*.23)))*2.),a3=exp(-dot(s-vec2(.1+.2*cos(t*.16),.78),s-vec2(.1+.2*cos(t*.16),.78))*1.6);
 vec3 warm=mix(G,vec3(dot(G,vec3(.33)))*vec3(1.25,.86,1.12),.55),room=G*.085+G*(a1*(.46+.16*pulse)+a2*.24+a3*(.22+.08*pulse))+warm*.13*smoothstep(.2,1.1,s.x+s.y);
 // a finger near it pulls the shape toward itself and warms it up
 float touch=exp(-dot(p-fin.xy,p-fin.xy)*2.6)*fin.z;d-=touch*.085;
 // the bottom has no edge at all: it comes apart into slow drifting smoke
 float low=smoothstep(-.22,.70,p.y),sm0=0.;if(low>0.&&d<1.4){vec2 u=p*vec2(1.5,1.15)+vec2(t*.05,-t*.11);u+=.35*vec2(vn(u*1.3+t*.07),vn(u*1.3+7.7-t*.05));sm0=(vn(u*.95)*.74+vn(u*1.9+3.1)*.26)-.5;}
 float ds=d-low*(sm0*.34+.018*sin(t*.9)),o=max(d,0.),os=max(ds,0.),lean=1.+.40*clamp(p.x,-1.2,1.2)*sin(t*.23+.8);
 // light spilling off the ring: tight and bright above. Where the line ends it swells into a soft column that pours down and spreads
 float wide=.050+.30*smoothstep(-.12,.80,p.y),fall=smoothstep(-.20,.10,p.y)*(1.-.45*smoothstep(.15,1.15,p.y)),pour=exp(-pow(min(abs(ds-.045)/wide,9.),1.8))*fall*(.53+.09*pulse)*lean;
 float glow=exp(-o/.032)*.40*(1.-low)+exp(-os/mix(.17,.34,low))*(.33+.08*pulse+.06*low)*mix(1.,lean,low)+pour*.8+touch*.35*exp(-o/.2);
 vec3 lit=room*(1.-.25*exp(-o/.3))+G*glow*(1.+.14*hit)+G*.30*pour*pour;
 // inside: near black, with a slow ribbon of the same light turning in it
 float in_=smoothstep(.02,-.02,d),an=t*.16,ca=cos(an),sa=sin(an);vec2 r=mat2(ca,-sa,sa,ca)*p;float rib=exp(-pow((r.x+.36*sin(r.y*2.7+t*.23))/(.29+.07*pulse),2.))*smoothstep(1.06,.36,length(p)),din=min(d,0.),rim=exp(din/.045)*.40*(1.-low)+exp(din/.13)*(.20+.10*pulse)*(1.-.6*low);
 vec3 grey=mix(G,vec3(dot(G,vec3(.33))),.45),dark=G*.045+vec3(.034,.006,.016)*smoothstep(.5,-.8,r.x)*(1.-rib)+(grey*.36+.03)*rib+G*rim+G*touch*.16;
 vec3 c=mix(mix(lit,dark,in_),mix(dark,lit,smoothstep(-.50,.26,ds)),low);
 // a wave leaves the ring with every digit
float go=1.-hit,dw=mix(d,ds,low),wv=exp(-pow(max(dw-go*.80,-9.)/mix(.10+.08*go,.26+.20*go,low),2.))*hit*sqrt(hit)*smoothstep(-.02,.10,dw);c+=G*wv*mix(.17,.13,low)*(1.+low*sm0*1.3);
 // the line itself
 float top=1.-smoothstep(-.34,.06,p.y),lw=w*px*(.95+.10*hit),core=exp(-pow(d/lw,2.)),halo=exp(-abs(d)/(lw*4.2))*.42,L=(core+halo)*top*line*(1.-melt);vec3 lc=mix(vec3(1.),G+.5,.35-.35*core);
 c=mix(c,room+G*glow*.55*(1.-in_),melt); // as the metal takes over, the shape lets go and only the room is left
 float far=length(q),gone=smoothstep(0.,.55,bg*1.55-.0-(1.-clamp(far*.8,0.,1.))*(1.-bg)*.75),A=mix(gone,fill,in_*(1.-melt));
 float air=(1.-in_)*(1.-gone)*clamp(glow*.55,0.,1.)*look;vec3 col=c*A+G*1.15*air;float al=A+air;

 L=clamp(L,0.,1.);col=col*(1.-L)+lc*L;al=al*(1.-L)+L;col+=(h1(gl_FragCoord.xy+fract(t)*61.)-.5)/170.*al;gl_FragColor=vec4(clamp(col,0.,1.),clamp(al,0.,1.));}`;
  // Liquid metal. A handful of drops that melt into one another; the light on them is read from O himself, so a drop at rest IS him, to the pixel.
  const LIQ = `precision highp float;uniform vec2 res;uniform vec4 b[11];uniform vec3 sq,eye;uniform float t,frac,level,wob,iri,a_,dz[11];uniform vec4 fl,haze;uniform vec3 pool;uniform vec2 view;uniform sampler2D me;
vec3 hue(float h){h=fract(h)*6.;vec3 a=vec3(.47,.27,1.),b=vec3(.93,.25,.74),c=vec3(1.,.42,.36),d=vec3(1.,.70,.27),e=vec3(.16,.83,.72),g=vec3(.20,.52,1.);float k=smoothstep(0.,1.,fract(h));return h<1.?mix(a,b,k):h<2.?mix(b,c,k):h<3.?mix(c,d,k):h<4.?mix(d,e,k):h<5.?mix(e,g,k):mix(g,a,k);}
void main(){vec2 f=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y),c0=b[0].xy;float R=b[0].z;
 vec2 z=f-c0;z=c0+z*vec2(1.-sq.x*.30,1.+sq.x*.42);vec2 g=vec2(0.);float d=1e5,rb=1.,zs=dz[0];
 // drops at the same distance melt together; drops far apart in depth pass in front of or behind each other
 for(int i=0;i<11;i++){float ri=b[i].z;if(ri<.6)continue;vec2 v=z-b[i].xy;float l=length(v)+1e-4,e=l-ri;vec2 ge=v/l;float si=dz[i];if(d>9e4){d=e;g=ge;rb=ri;zs=si;}else{float near=1.-smoothstep(.30,.75,abs(log(si/zs)));if(near<.02&&d<0.&&e<0.){if(si>zs){d=e;g=ge;rb=ri;zs=si;}continue;}float k=min(rb,ri)*b[i].w*near+1.,h=clamp(.5+.5*(e-d)/k,0.,1.);d=mix(e,d,h)-k*h*(1.-h);g=mix(ge,g,h);rb=mix(ri,rb,h);zs=mix(si,zs,h);}}
 float an=atan(g.y,g.x);d+=wob*min(rb,R)*(.026*sin(an*2.+t*13.)+.014*sin(an*3.-t*19.));
 vec2 fs=(f-fl.xy)/vec2(fl.z,fl.z*.26);float sh=fl.w*exp(-dot(fs,fs)*1.7);vec4 under=vec4(pool*sh,haze.a>.5?sh:sh*.30);
 float soft=.9+max(0.,zs-1.35)*3.2*res.x/1100.+max(0.,.5-zs)*1.6,al=smoothstep(soft,-soft,d);if(al<=0.){gl_FragColor=under*a_;return;}
 float dep=clamp(1.+d/rb,0.,1.);vec2 n=g*dep;n+=wob*.055*smoothstep(.35,.9,rb/R)*vec2(sin(z.y/R*3.2+t*11.),sin(z.x/R*3.2-t*9.))*(1.-dep*dep);n+=view*dep*(1.-dep*.35);float nl=length(n);n*=min(1.,.985/max(nl,1e-3));
 vec4 m=texture2D(me,.5+n*frac);vec3 c=m.rgb/max(m.a,.35);float rim=pow(min(nl,1.),4.);
 c+=(hue(n.x*.22+n.y*.30+t*.55)-.35)*rim*iri*.75;c+=pow(max(0.,1.-length(n-vec2(-.42,-.5))*2.6),2.)*.35*iri;
 float off=clamp((1.-zs)/.86,0.,1.),lum=dot(c,vec3(.33));c=mix(c,mix(vec3(lum),haze.rgb,.42),off*.55);c*=1.+.10*clamp(zs-1.,0.,1.5)*(1.-nl*nl); // far away the air takes his color, up close he is brightest
 if(eye.x>.01){vec2 q=(z-c0)/R-eye.yz;q.x=abs(q.x)-.29;float hh=max(.012,.145*eye.x),e=length(vec2(q.x,max(abs(q.y)-hh,0.)))-.095,px=1.6/R;vec2 hl=q-vec2(.03,-hh*.75);c=mix(c,vec3(.025,.025,.04),smoothstep(px,-px,e));c+=smoothstep(.034+px,.034-px,length(hl))*.9*step(.5,eye.x);}
 float y=(z.y-c0.y)/R-level-.07*sin(z.x/R*4.+t*13.)-.04*sin(z.x/R*8.-t*17.),up=smoothstep(-.02,.02,y);c+=vec3(.9,.95,1.)*exp(-y*y*900.)*step(-1.5,level)*.7; // it rises inside the ring like mercury, with a bright lip
 al*=up;gl_FragColor=(vec4(clamp(c,0.,1.)*al,al)+under*(1.-al))*a_;}`;
  const HUE = { base: [.26, .45, .78], ok: [.20, .60, .42], bad: [.86, .30, .34] };
  let pace = 0, owe = 0, root, cv, gl, P, U, on = false, raf = 0, last = 0, t = 30 + Math.random() * 60, S, mood = 'base', shape = 0, big = 0, fly = null, res = null, slow = 16, q = 1, wait = 0, pend = null, layout = null, touch = false, padOn = false;
  const spring = (o, to, k, d, dt) => { for (let i = 0; i < 2; i++) { const h = dt / 2; o.s += ((to - o.v) * k - o.s * d) * h; o.v += o.s * h; } return o.v; }, s0 = (v) => ({ v, s: 0 });
  function place() { const W = root.clientWidth, H = root.clientHeight, pad = padOn, r = pad ? Math.min(W * .40, H * .222, 260) : Math.min(W * .43, H * .37, 330); layout = { W, H, R: r * (big ? 1 : .88), x: W / 2, y: pad ? Math.max(r + 58, H * .315) : H * .47 }; }
  function build() {
    gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false }); if (!gl) return false; const p = gl.createProgram(); for (const [k, x] of [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [gl.FRAGMENT_SHADER, FRAG]]) { const h = gl.createShader(k); gl.shaderSource(h, x); gl.compileShader(h); gl.attachShader(p, h); }
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('front door', gl.getProgramInfoLog(p)); return false; } gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    U = {}; for (const k of ['res', 'at', 't', 'R', 'n', 'px', 'bg', 'fill', 'line', 'hit', 'look', 'G', 'melt', 'fin']) U[k] = gl.getUniformLocation(p, k); P = p; return true;
  }
  // Made ready while the PIN is being typed, so nothing has to load once he moves.
  let LP = null, LU = null, me = null; function metal() { if (LP || !gl) return LP; const p = gl.createProgram(); for (const [k, x] of [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [gl.FRAGMENT_SHADER, LIQ]]) { const h = gl.createShader(k); gl.shaderSource(h, x); gl.compileShader(h); gl.attachShader(p, h); } gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('liquid', gl.getProgramInfoLog(p)); return null; } LU = {}; for (const k of ['res', 'b', 'sq', 'eye', 't', 'frac', 'level', 'wob', 'iri', 'a_', 'me', 'dz', 'fl', 'haze', 'pool', 'view']) LU[k] = gl.getUniformLocation(p, k); return LP = p; }
  function wear(c) { me = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, me); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); }
  function size() { const W = root.clientWidth, H = root.clientHeight, d = Math.min(Math.min(3, devicePixelRatio || 1), Math.sqrt(2.6e6 / (W * H))) * q, w = Math.round(W * d), h = Math.round(H * d); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } return w / W; }
  function frame(ms) {
    if (!on) return; raf = requestAnimationFrame(frame); if (document.hidden) { last = ms; return; } const raw = ms - last, dt = Math.min(.034, raw / 1000 || .016); last = ms; pace = pace ? pace + (dt - pace) * .22 : dt; owe += dt - pace; const step = pace + owe * .12; owe -= owe * .12; t += step; draw(step, ms);
    if (raw < 120) slow += (raw - slow) * .06; if (slow > 23 && ms > wait && q > .7 && !fly) { q *= .82; wait = ms + 900; slow = 16; } // a tired phone gets a softer picture, never a slower one
  }
  // A smooth curve with no kinks, measured along its length and travelled with one speed profile: a quick gather, full pace through the turn, a clean arrival.
  function curve(P, by) { // a natural spline through the points, per axis
    const n = P.length, X = [0]; const B = by || P; for (let i = 1; i < n; i++) X.push(X[i - 1] + Math.pow(Math.hypot(B[i][0] - B[i - 1][0], B[i][1] - B[i - 1][1], (B[i][2] - B[i - 1][2]) * 150), .62)); const M = [0, 1, 2].map((a) => { const y = P.map((p) => p[a]), c = Array(n).fill(0), d = Array(n).fill(0), m = Array(n).fill(0); for (let i = 1; i < n - 1; i++) { const h0 = X[i] - X[i - 1], h1 = X[i + 1] - X[i], b = 2 * (h0 + h1) - h0 * c[i - 1]; c[i] = h1 / b; d[i] = (6 * ((y[i + 1] - y[i]) / h1 - (y[i] - y[i - 1]) / h0) - h0 * d[i - 1]) / b; } for (let i = n - 2; i > 0; i--) m[i] = d[i] - c[i] * m[i + 1]; return m; });
    return (u) => { u = clamp(u) * X[n - 1]; let i = 0; while (i < n - 2 && u > X[i + 1]) i++; const h = X[i + 1] - X[i], a = (X[i + 1] - u) / h, b = 1 - a; return [0, 1, 2].map((q) => a * P[i][q] + b * P[i + 1][q] + ((a * a * a - a) * M[q][i] + (b * b * b - b) * M[q][i + 1]) * h * h / 6); };
  }
  // The room has depth. A point is a place on the glass plus how large he looks there: 1 is home, .15 is far down the room, 3 is right against your eyes.
  // The path itself is worked out in the room and then seen through a lens, so he really accelerates as he comes at you and shrinks toward one vanishing point as he goes.
  const EYE = .42, lens = (L) => [L.W / 2, L.H * EYE], FLOOR = .30;
  function flight(P, T, L, dur, gather = .16, brake = .70) {
    const [vx, vy] = lens(L), W3 = P.map(([x, y, s]) => [(x - vx) / s, (y - vy) / s, 1 / s * 240]), C = curve(W3, P.map(([x, y, s]) => [x, y, Math.log(s)])), see = (u) => { const w = C(u), s = 240 / Math.max(64, w[2]); return [vx + w[0] * s, vy + w[1] * s, s]; };
    const N = 360, S_ = [0]; let pr = see(0); for (let i = 1; i <= N; i++) { const p = see(i / N), m = Math.sqrt((p[2] + pr[2]) / 2); S_.push(S_[i - 1] + Math.hypot((p[0] - pr[0]) / m, (p[1] - pr[1]) / m, Math.log(p[2] / pr[2]) * L.W * .42)); pr = p; }
    const v = (k) => .10 + sm(0, gather, k) * (1 - .84 * sm(brake, 1, k)), K = [0]; for (let i = 1; i <= N; i++) K.push(K[i - 1] + (v((i - 1) / N) + v(i / N)) / 2);
    return (t) => { const k = clamp(t / dur) * N, i = Math.min(N - 1, Math.floor(k)), s = mix(K[i], K[i + 1], k - i) / K[N] * S_[N]; let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; if (S_[m] <= s) a = m; else b = m; } const p = see((a + clamp((s - S_[a]) / (S_[b] - S_[a] || 1))) / N); return [p[0], p[1], p[2] * T.r]; };
  }
  // Each entrance is a way of moving, all in the same metal. `at` gives his place, `drops` what splits off, `hits` where he strikes something. Times are in seconds, after the metal has filled the ring.
  const MOVES = {
    // confident: dives to the far end of the room, banks, and comes back past your face
    loop([x, y, r], T, L, w, cx) { const H = L.H, land = 1.72; return { land, clip: 'wake', at: flight([[x, y, r / T.r], [cx + w * .16, mix(y, H * .37, .4), 1.15], [cx + w * .34, H * .37, .32], [cx + w * .10, H * .33, .15], [cx - w * .46, H * .44, .42], [cx - w * .50, H * .74, 1.7], [cx + w * .34, H * .84, 2.9], [cx + w * .92, H * .50, 1.35], [cx + w * .42, H * .20, .62], [T.x, T.y, 1]], T, L, land) }; },
    // playful: drops to the far floor and bounces toward you, each one closer, then springs up into place
    skip([x, y, r], T, L, w, cx) {
      const [vx, vy] = lens(L), F = L.H * FLOOR, R = T.r, on = (X, s) => [(X - vx) / s, F - R, 1 / s], A = [(x - vx) / (r / R), (y - vy) / (r / R), R / r], B = [on(cx + w * .30, .27), on(cx - w * .40, .62), on(cx + w * .30, 1.75)], Z = [T.x - vx, T.y - vy, 1], ts = [0, .46, .80, 1.12, 1.66], up = [0, F * 1.15, F * .92, 0], land = ts[4], see = ([X, Y, z]) => [vx + X / z, vy + Y / z, R / z], G = [A, ...B, Z];
      return { land, clip: 'wake', hits: B.map((b, n) => { const s = 1 / b[2]; return [ts[n + 1], vx + b[0] * s, vy + F * s, [5, 8, 11][n], Math.min(1.5, .35 + s * .7)]; }), at: (t) => { let n = 0; while (n < 3 && t >= ts[n + 1]) n++; const k = clamp((t - ts[n]) / (ts[n + 1] - ts[n])), a = G[n], b = G[n + 1], e = n === 3 ? 1 - Math.pow(1 - k, 2.3) : n ? k : k * (.35 + .65 * k), h = n === 3 ? 1 - Math.pow(1 - k, 2.6) : n ? k : k * k; return see([mix(a[0], b[0], e), n === 0 ? mix(a[1], b[1], h) - F * .25 * Math.sin(Math.PI * Math.min(1, k * 1.7)) * (k < .59 ? 1 : 0) : mix(a[1], b[1], h) - up[n] * 4 * k * (1 - k), n === 0 ? mix(a[2], b[2], 1 - Math.pow(1 - k, 1.6)) : mix(a[2], b[2], e)]); } };
    },
    // show-off: bursts into moons that swing round behind him and out past the glass, then pour back in
    split([x, y, r], T, L, w, cx) {
      const land = 1.74, main = flight([[x, y, r / T.r], [cx + w * .16, L.H * .46, .62], [cx - w * .10, L.H * .40, .42], [cx + w * .04, L.H * .44, .95], [T.x, T.y, 1]], T, L, land, .10, .74); return { land, clip: 'wake', lag: .5, at: main, drops: (t) => { const c = main(t), s0_ = c[2] / T.r, k = clamp(t / (land + .04)), o = Math.pow(Math.sin(Math.PI * Math.pow(k, .80)), .8); return Array.from({ length: 7 }, (_, i) => { const a = i * .8976 + 9.6 * k * k * (3 - 2 * k) + .5, d = 2.5 * o * (.70 + .30 * Math.sin(i * 2.4 + 1)), tilt = .42 + .30 * Math.sin(i * 1.7), z = 1 / s0_ - Math.sin(a) * d * .30, s = 1 / Math.max(.30, z), q = clamp((o - .02) * 6); return [c[0] + Math.cos(a) * d * T.r * s * .86, c[1] + Math.sin(a) * tilt * d * T.r * s * .62, T.r * s * (.27 + .11 * Math.sin(i * 1.9)) * q, .9, s]; }); } };
    },
    // cheeky: shoots off down the room, then leans in right by your eyes, dives away and springs home
    peek([x, y, r], T, L, w, cx) {
      const H = L.H, a = .46, b = 1.02, land = 1.84, big = 1.95, py = H * .56, in_ = T.r * .62, out = flight([[x, y, r / T.r], [cx + w * .22, H * .40, .42], [cx + w * .52, H * .38, .17], [cx + w * 1.3, H * .40, .12]], T, L, a, .16, 9), home = flight([[in_, py, big], [in_ - T.r * .5, py + H * .01, big * 1.04], [cx + w * .34, H * .47, .50], [cx + w * .16, H * .34, .30], [cx - w * .16, H * .27, .58], [T.x, T.y, 1]], T, L, land - b, .20, .72);
      return { land, clip: 'wake', at: (t) => { if (t < a) return out(t); if (t < b) { const k = Math.max(0, t - a - .03); return [mix(-T.r * big * 1.3, in_, 1 - Math.exp(-k * 12) * Math.cos(k * 11)), py, T.r * big]; } return home(t - b); },
        eyes: (t) => { if (t < a) return [0, 0, 0]; const k = t - a, blink = 1 - .95 * Math.max(0, 1 - Math.abs(k - .38) / .055); return [(t < b ? sm(.02, .10, k) * blink : 1 - sm(land - .20, land - .06, t)), mix(.16, .30, sm(.1, .2, k)) * (1 - sm(b, land, t)), -.04 - .16 * sm(.20, .28, k) * (1 - sm(b, land, t))]; } };
    },
    // daring: falls away to a speck, then corkscrews straight at you until he fills the glass, and snaps back
    dive([x, y, r], T, L, w, cx) {
      const H = L.H, land = 1.78, P = [[x, y, r / T.r], [cx + w * .02, mix(y, H * .43, .35), 1.25], [cx + w * .04, H * .43, .36], [cx - w * .02, H * .415, .13]]; for (const [a, s, d] of [[.4, .20, .30], [2.3, .38, .42], [4.2, .78, .52], [5.9, 1.75, .46]]) P.push([cx + Math.cos(a) * w * d, H * .45 + Math.sin(a) * w * d * .95, s]); P.push([cx + w * .02, H * .56, 3.5], [cx - w * .10, H * .40, 1.45], [T.x, T.y, 1]); return { land, clip: 'wake', at: flight(P, T, L, land, .12, .80) };
    },
  };
  const FILL = .34; let forced = ''; const pick = () => { const all = Object.keys(MOVES); let was = ''; try { was = localStorage.getItem('os.move') || ''; } catch { /* private */ } const l = all.filter((k) => k !== was), m = forced || (was ? l[Math.floor(Math.random() * l.length)] : 'loop'); try { localStorage.setItem('os.move', m); } catch { /* private */ } return m; };
  function draw(dt, ms) {
    place(); const L = layout, C = HUE[mood], c = S.G.map((g, i) => spring(g, C[i], 34, 11.5, dt)); let x = spring(S.x, L.x, 70, 15, dt), y = spring(S.y, L.y, 70, 15, dt), r = spring(S.r, L.R, 78, 13.5, dt), n = spring(S.n, shape ? 2 : 5.2, 60, 13, dt), bg = 1, fill = 1, rg = 0, line = 1;
    S.hit = Math.max(0, S.hit - dt * .95); const open = clamp(S.in += dt / 1.1), o = 1 - Math.pow(1 - open, 3); r *= .72 + .28 * o; line = sm(.25, 1, open);
    if (S.shake > 0) { S.shake = Math.max(0, S.shake - dt * 2.2); x += Math.sin(S.shake * 26) * 13 * S.shake; }
    // idle: it breathes, leans and never quite settles
    r *= 1 + .011 * Math.sin(t * 1.25) + .006 * Math.sin(t * .71); n += .16 * Math.sin(t * .53) * (shape ? .5 : 1); if (!fly) { x += 1.8 * Math.sin(t * .47); y += 2.6 * Math.sin(t * .62 + 1); } const F = S.f; F[2] += ((F.on ? 1 : 0) - F[2]) * Math.min(1, dt * (F.on ? 9 : 2.6)); F.x += (F.tx - F.x) * Math.min(1, dt * 12); F.y += (F.ty - F.y) * Math.min(1, dt * 12);
    let melt = 0, liq = null;
    if (fly) { const f = fly; f.s += dt * (f.fast ? 2.2 : 1); const k = f.s, T = f.to; f.from ||= [x, y, r];
      if (T) { const w = Math.min(L.W, 860) / 2, M = f.move ||= MOVES[f.kind = pick()](f.from, T, L, w, L.W / 2), u = k - FILL, Q = f.q ||= { v: 0, s: 0 }, at = (q) => { const p = M.at(Math.max(0, q)); return q < 0 ? [p[0], p[1] + 5 * sm(-FILL, 0, q), p[2] * (1 + .05 * sm(-FILL, -.06, q))] : [p[0], p[1] + 5 * (1 - sm(0, .1, q)), p[2] * (1 + .05 * (1 - sm(0, .12, q)))]; }, END = M.land; [x, y, r] = at(u);
        for (const h of M.hits || []) if (!h.done && u >= h[0]) { h.done = 1; Q.s += h[3]; window.Light?.ripple(h[1], h[2], 'o', h[4] || .9); }
        if (u >= END && !f.hit) { f.hit = 1; Q.s += 7.5; window.Light?.ripple(T.x, T.y, 'o', 1); }
        spring(Q, 0, 420, 15, dt); const p0 = at(u - .012), sp = Math.hypot(x - p0[0], y - p0[1]) / .012, dive = clamp(Math.abs(Math.log(r / Math.max(1, p0[2]))) / .012 / 7), run = clamp(sp / 1500 + dive * .5) * (1 - sm(END - .12, END + .05, u)), B = [[x, y, r * (1 - .10 * run), 1, r / T.r]]; f.run = (f.run || 0) + (run - (f.run || 0)) * Math.min(1, dt * 14);
        const lag = M.lag ?? 1; for (const [b, z, m] of [[.011, .93, .8], [.022, .83, .9], [.034, .70, 1.1], [.046, .56, 1.3], [.058, .42, 1.5], [.070, .29, 1.7], [.082, .18, 1.8], [.114, .12, .5]]) { const p = at(u - b * lag * (.4 + .6 * clamp(r / T.r * 1.5))), gap = Math.hypot(p[0] - x, p[1] - y); B.push([p[0], p[1], Math.min(p[2], r * 1.5) * z * sm(0, r * .16, gap), m * clamp(gap / (r * .75), .08, 1), p[2] / T.r]); } // what trails him is where he just was, thinning out: it bends with every turn and catches up when he stops
        if (M.drops) for (const [i, q] of M.drops(Math.max(0, u)).slice(0, 7).entries()) B[i < 4 ? 7 + i : i] = u > 0 ? q : [0, 0, 0, 0];
        if (u > .1 && u < END && window.Light && bg < 1 && r < T.r * 1.8 && r > T.r * .3) Light.stir(x, y, (x - p0[0]) * 1.2, (y - p0[1]) * 1.2);
        melt = sm(FILL * .80, FILL * 1.25, k); line = 1 - sm(FILL * .7, FILL * 1.2, k); fill = 1; bg = 1 - sm(.10, .62, u);
        const seen = 1 - sm(END + .215, END + .27, u); liq = { B, eye: M.eyes?.(u) || [0, 0, 0], sq: clamp(Q.v, -.7, .75), level: k > FILL ? -99 : mix(1.25, -1.6, sm(.02, FILL, k)), wob: clamp(.25 + f.run * 1.1 + Math.abs(Q.v) * .5) * (1 - sm(END + .02, END + .18, u)), iri: sm(0, .2, u) * (1 - sm(END - .15, END + .14, u)), a: seen };
        { const s = r / T.r, [vx, vy] = lens(L), away = sm(0, .22, u) * (1 - sm(END - .34, END, u)), fy = vy + L.H * FLOOR * s, high = clamp((fy - y - r) / (L.H * .5 * s)); liq.view = [(x - vx) / L.W * .55 * away, (y - vy) / L.H * .55 * away]; liq.floor = [x, fy, r * (1.05 + 1.1 * high), away * (1 - .62 * high) * clamp(s * 3) * .62]; // what he throws on the floor shows how high and how near he is
          const bgc = $('#light'), env = sm(.05, .4, u) * (1 - sm(END - .30, END + .12, u)); if (bgc) bgc.style.transform = env > .001 ? `translate(${((vx - x) * .055 * env).toFixed(1)}px,${((vy - y) * .040 * env).toFixed(1)}px) scale(${(1 + env * (.075 + .045 * Math.max(-1.2, Math.log(s)))).toFixed(4)})` : ''; } // the room slides the other way behind him
        if (u >= END + .19 && !f.awake) { f.awake = 1; f.wake?.(Q.v, Q.s); } if (u >= END + .25 && !f.landed) { f.landed = true; f.land?.(); } if (u > END + .36) return shut();
      }
      else { [x, y, r] = f.from; r *= 1 + .25 * sm(0, .8, k); line = 1 - sm(0, .5, k); fill = 1 - sm(.05, .6, k); }
      if (!T) { bg = 1 - sm(0, .7, k); if (k > .75) return shut(); }
    }
    const d = size(); if (gl && !gl.isContextLost()) {
      gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.viewport(0, 0, cv.width, cv.height); gl.useProgram(P);
      if (bg > 0) { gl.uniform2f(U.res, cv.width, cv.height); gl.uniform2f(U.at, x * d, y * d); gl.uniform1f(U.R, Math.max(4, r * d)); for (const [k, v] of Object.entries({ t, n: Math.max(1.9, n), px: d * 1.15, bg, fill, line, melt, hit: S.hit, look: fly ? 1 - sm(.2, .7, fly.s - FILL) : 1 })) gl.uniform1f(U[k], v); gl.uniform3f(U.G, ...c); gl.uniform3f(U.fin, (F.x - x) / r, (F.y - y) / r, fly ? 0 : F[2]); gl.drawArrays(gl.TRIANGLES, 0, 3); } else { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
      if (liq && metal() && me) { const q_ = liq.floor, on_ = [...liq.B.filter((b) => b[2] > .5), ...(q_ && q_[3] > .01 ? [[q_[0], q_[1], q_[2] * 1.1]] : [])], pad = 1.7, x0 = Math.min(...on_.map((b) => b[0] - b[2] * pad)) * d, x1 = Math.max(...on_.map((b) => b[0] + b[2] * pad)) * d, y0 = Math.min(...on_.map((b) => b[1] - b[2] * pad)) * d, y1 = Math.max(...on_.map((b) => b[1] + b[2] * pad)) * d; gl.useProgram(LP); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.max(0, Math.floor(x0)), Math.max(0, Math.floor(cv.height - y1)), Math.max(1, Math.ceil(x1 - Math.max(0, x0))), Math.max(1, Math.ceil(Math.min(cv.height, y1) - y0))); // only the few pixels he covers are drawn
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, me); gl.uniform1i(LU.me, 0); gl.uniform2f(LU.res, cv.width, cv.height); gl.uniform4fv(LU.b, Array.from({ length: 11 }, (_, i) => { const b = liq.B[i] || [0, 0, 0, 0]; return [b[0] * d, b[1] * d, b[2] * d, b[3]]; }).flat()); gl.uniform1fv(LU.dz, Array.from({ length: 11 }, (_, i) => Math.max(.05, liq.B[i]?.[4] ?? 1))); { const dk = document.documentElement.classList.contains('dk'), q = liq.floor || [0, 0, 1, 0]; gl.uniform4f(LU.fl, q[0] * d, q[1] * d, Math.max(1, q[2] * d), q[3] * (dk ? .85 : .42)); gl.uniform4f(LU.haze, ...(dk ? [.10, .07, .20, 0] : [.80, .84, .96, 1])); gl.uniform3f(LU.pool, ...(dk ? [.34, .28, .62] : [.16, .17, .36])); gl.uniform2f(LU.view, ...(liq.view || [0, 0])); } gl.uniform3f(LU.sq, liq.sq, 0, 0); gl.uniform3f(LU.eye, ...liq.eye); for (const [k, v] of Object.entries({ t: t % 100, frac: fly?.frac || .3, level: liq.level, wob: liq.wob, iri: liq.iri, a_: liq.a })) gl.uniform1f(LU[k], v); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    }
    $('.pin', root).style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px)`;
  }
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), ARROW = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10h12M11 5l5 5-5 5"/></svg>';
  function page(bar) { const m = document.documentElement, k = $('meta[name=theme-color]'); if (bar) { m.style.setProperty('--page', '#0b1428'); if (k) { k._was ??= k.content; k.content = '#0b1428'; } } else { m.style.removeProperty('--page'); if (k?._was !== undefined) { k.content = $('#os.night') ? '#060609' : '#f7f7f8'; delete k._was; } } }
  function open() {
    if (on) return true; touch = matchMedia('(pointer:coarse)').matches; root = document.createElement('div'); root.id = 'portal'; root.dataset.own = 1; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Front door');
    root.innerHTML = `<canvas aria-hidden="true"></canvas><div class="pin"><div class="pinIn"></div></div><div class="keys" aria-label="Number pad" hidden>${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, 'x'].map((k) => k === '' ? `<button type="button" data-face hidden aria-label="Use Face ID">${window.Phone ? Phone.icon(28) : ''}</button><span></span>` : `<button type="button" data-key="${k}" aria-label="${k === 'x' ? 'Delete' : k}">${k === 'x' ? '<svg width="26" height="20" viewBox="0 0 26 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.500 2.500H22a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H8.500L2 10zM12.500 7l6 6M18.500 7l-6 6"/></svg>' : k}</button>`).join('')}</div><button type="button" class="alt" hidden></button>`;
    $('#os').append(root); cv = $('canvas', root); mood = 'base'; shape = big = 0; fly = null; q = 1; slow = 16; padOn = touch; place(); S = { x: s0(layout.x), y: s0(layout.y), r: s0(layout.R), n: s0(5.2), G: HUE.base.map(s0), hit: 0, shake: 0, in: 0, f: Object.assign([0, 0, 0], { x: layout.x, y: layout.y, tx: layout.x, ty: layout.y, on: false }) }; const ok = build(); root.classList.toggle('flat', !ok);
    root.addEventListener('pointerdown', (x) => { const b = x.target.closest('[data-key]'); if (b) { x.preventDefault(); key(b.dataset.key); b.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(.9)', offset: .25 }, { transform: 'scale(1)' }], { duration: 260 }); } });
    const feel = (x) => { const b = root.getBoundingClientRect(), F = S.f; F.tx = x.clientX - b.x; F.ty = x.clientY - b.y; if (!F.on && F[2] < .05) { F.x = F.tx; F.y = F.ty; } F.on = true; clearTimeout(F.off); if (x.pointerType === 'mouse') F.off = setTimeout(() => { F.on = false; }, 1400); };
    root.addEventListener('pointermove', feel); root.addEventListener('pointerdown', (x) => { feel(x); if (!x.target.closest('button,input')) { S.hit = Math.max(S.hit, .7); S.r.s += layout.R * .09; } }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) root.addEventListener(k, (x) => { if (x.pointerType !== 'mouse' || k === 'pointerleave') S.f.on = false; });
    root.addEventListener('click', (x) => { if (x.target.closest('[data-key]')) { if (!x.detail) key(x.target.closest('[data-key]').dataset.key); return; } if (x.target.closest('[data-face]')) return done({ face: true }); if (x.target.closest('.alt')) return done({ alt: true }); if (x.target.closest('.goOn')) done({ ok: true }); }); root.addEventListener('submit', (x) => { x.preventDefault(); const f = $('input[type=password]', root); if (f.value) done({ value: f.value }); });
    addEventListener('keydown', keys, true); on = true; last = performance.now(); page(true); window.Light && (Light.busy = Infinity); window.Cast?.hush(true); LP = me = null; setTimeout(() => { if (on) { metal(); gl.useProgram(P); } }, 500); setTimeout(() => window.Light?.warm(), 900); raf = requestAnimationFrame(frame); return true;
  }
  const hurry = () => { if (fly && fly.s > .4) fly.fast = true; }; // a tap during the flight brings him in sooner
  function shut() { { const l = $('#light'); if (l) l.style.transform = ''; } removeEventListener('pointerdown', hurry, true); on = false; cancelAnimationFrame(raf); removeEventListener('keydown', keys, true); root.remove(); gl?.getExtension('WEBGL_lose_context')?.loseContext(); gl = null; const f = fly; fly = null; f?.end?.(); }
  function keys(x) { if (!on || !pend || x.metaKey || x.ctrlKey || x.altKey) return; if (pend.kind === 'pin') { if (/^\d$/.test(x.key)) { x.preventDefault(); if (!x.repeat) key(x.key); } else if (x.key === 'Backspace') { x.preventDefault(); key('x'); } } else if (pend.kind === 'go' && x.key === 'Enter' && !x.target.closest?.('button')) { x.preventDefault(); done({ ok: true }); } x.stopPropagation(); }
  let code = '', dots = 0;
  function boxes() { root.querySelectorAll('.bx').forEach((b, i) => { const full = i < code.length; b.classList.toggle('on', full); b.classList.toggle('at', i === code.length); if (!full) b.textContent = ''; }); $('.boxes', root)?.setAttribute('aria-label', `${code.length} of 4 digits entered`); }
  function key(k) {
    if (pend?.kind !== 'pin' || pend.busy) return; if (k === 'x') { code = code.slice(0, -1); return boxes(); } if (code.length > 3) return; code += k; const b = root.querySelectorAll('.bx')[code.length - 1]; boxes(); b.textContent = k; b.animate?.([{ transform: 'scale(.82)' }, { transform: 'scale(1.1)', offset: .4 }, { transform: 'scale(1)' }], { duration: 300, easing: 'ease-out' }); setTimeout(() => { if (b.textContent) b.innerHTML = '<i></i>'; }, code.length > 3 ? 240 : 520); S.hit = .85; S.r.s += layout.R * .11;
    if (code.length === 4) { pend.busy = true; const v = code; setTimeout(() => done({ value: v }), 330); }
  }
  function done(v) { if (!pend) return; const p = pend; pend = null; p.ok(v); }
  // One step of the sequence. Resolves with what the person did.
  function ask({ kind = 'go', title, note = '', alt = '', round = true, wide = true, tone = 'base', keep = false, face = false }) {
    open(); mood = tone; shape = +round; big = +wide; code = ''; const box = $('.pinIn', root), old = keep && kind === 'go' ? `<div class="boxes" aria-hidden="true">${'<span class="bx on"><i></i></span>'.repeat(4)}</div>` : '', pane = document.createElement('div'); pane.className = 'pane' + (tone === 'ok' ? ' okd' : ''); [...box.children].forEach((x) => { x.classList.add('out'); setTimeout(() => x.remove(), 320); });
    pane.innerHTML = `<h1>${esc(title)}</h1>${kind === 'pin' ? '<div class="boxes" role="img"><span class="bx"></span><span class="bx"></span><span class="bx"></span><span class="bx"></span></div>' : old || ''}${kind === 'pass' ? '<form><input type="text" name="username" value="owner" autocomplete="username" hidden><input type="password" autocomplete="current-password" aria-label="Passcode" placeholder="Passcode"><button class="goOn2" aria-label="Continue">' + ARROW + '</button></form>' : ''}${kind === 'go' ? `<button type="button" class="goOn" aria-label="Continue">${ARROW}</button>` : ''}<p class="note" role="status">${esc(note)}</p>`;
    box.append(pane); const K = $('.keys', root), pad = padOn = kind === 'pin' && touch; K.hidden = false; K.classList.toggle('on', pad); K.inert = !pad; { const f = $('[data-face]', root); f.hidden = !face; f.nextElementSibling.hidden = face; } const a = $('.alt', root); a.hidden = !alt; a.textContent = alt; a.classList.toggle('mid', !pad); if (kind === 'pin') boxes(); if (kind === 'pass' && !touch) $('input[type=password]', pane).focus(); if (kind === 'go') { S.hit = 1; if (!touch) $('.goOn', pane).focus({ preventScroll: true }); }
    return new Promise((ok) => { pend = { kind, ok }; });
  }
  const bad = async (note) => { mood = 'bad'; S.shake = 1; const n = root.querySelector('.pane:not(.out) .note'); if (n) n.textContent = note || ''; root.querySelectorAll('.pane:not(.out) .bx').forEach((b) => b.classList.add('no')); await new Promise((r) => setTimeout(r, 760)); mood = 'base'; };
  // Leaves for good. With a character it flies back and becomes him, otherwise it simply lifts away.
  async function leave(hero, onLand) {
    if (!on) return onLand?.(); const calm = window.Cast?.env.calm; let pod = null; root.classList.add('leaving'); pend = null; shape = 1; big = 1; padOn = false; S.f.on = false; addEventListener('pointerdown', hurry, true); if (hero && !calm && gl) pod = await Cast.pod(hero); page(false); if (window.Light) { Light.warm(); Light.busy = 0; Light.easy = performance.now() + 1900; } window.Cast?.hush(false); if (pod && !metal()) { pod.wake(); pod = null; } if (pod) { wear(pod.still); await new Promise((r) => setTimeout(r, 60)); } // everything heavy is done before he moves
    return new Promise((ok) => { const base = root.getBoundingClientRect(); fly = { s: 0, end: () => { ok(!!pod); if (!pod) onLand?.(); } }; if (pod) { const b = pod.at(); Object.assign(fly, { frac: pod.frac, to: { x: b.x - base.x, y: b.y - base.y, r: b.r }, wake: (v, s) => pod.wake(v, s), land: () => onLand?.() }); } });
  }
  window.Portal = { open, ask, bad, give: (v) => done(v), leave, get on() { return on; }, _test: { move(m) { forced = m; }, get S() { return S; }, step: (dt) => draw(dt, 0), peek: () => { draw(0, 0); return cv.toDataURL('image/png'); }, hold() { cancelAnimationFrame(raf); raf = 0; }, fly: () => fly } };
})();

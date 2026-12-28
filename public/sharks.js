/* Sharks made of characters. Each is a real 3D body, swimming in real water, read off cell by cell and printed as glyphs over the waves. */
window.Sharks = (() => {
  const { sin, cos, PI, abs, min, max, exp, hypot, random, floor, round, atan2 } = Math, cl = (x, a = 0, b = 1) => min(b, max(a, x));
  // Glyphs in order: seven steps of weight with six to choose from, then the ones that draw an edge.
  const SETS = ['.,`\':-', '-:~;=\\', 'o/\\|i+', 'cx*7L%', 'X0oS3%', '#%X8K&', '#@W$MB'], EDGES = '/\\|-_"^', GLYPHS = SETS.join('') + EDGES, NG = GLYPHS.length;
  const VS = 'attribute vec2 a;uniform vec4 q;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(mix(q.xy,q.zw,v),0.,1.);}';
  // The body, seen by a camera that looks down into the water. One sample is a quarter of a character.
  const BODY = `precision highp float;varying vec2 v;uniform vec4 box;uniform mat3 B;uniform vec4 w;uniform vec3 lt;uniform float jaw;
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float tri(vec2 p,vec2 a,vec2 b,vec2 c){vec2 e0=b-a,e1=c-b,e2=a-c,v0=p-a,v1=p-b,v2=p-c,q0=v0-e0*clamp(dot(v0,e0)/dot(e0,e0),0.,1.),q1=v1-e1*clamp(dot(v1,e1)/dot(e1,e1),0.,1.),q2=v2-e2*clamp(dot(v2,e2)/dot(e2,e2),0.,1.);float s=sign(e0.x*e2.y-e0.y*e2.x);vec2 d=min(min(vec2(dot(q0,q0),s*(v0.x*e0.y-v0.y*e0.x)),vec2(dot(q1,q1),s*(v1.x*e1.y-v1.y*e1.x))),vec2(dot(q2,q2),s*(v2.x*e2.y-v2.y*e2.x)));return -sqrt(d.x)*sign(d.y);}
float slab(float d,float z,float t){vec2 q=vec2(d,abs(z)-t);return min(max(q.x,q.y),0.)+length(max(q,0.));}
// w: beat, how hard it beats, bend into the turn, flap
float wag(float x){float k=smoothstep(.62,-1.1,x);return w.y*(.030+.26*k*k)*sin(w.x+x*3.3)+w.z*(x-.25)*(x-.25)*.55;}
float girth(float x){float t=clamp((x+.92)/1.92,0.,1.);return .225*pow(t,.72)*pow(1.-t,.42)*1.80+.016;}
float map(vec3 p){p.z-=wag(p.x);float d,r=girth(p.x);float up=p.y>0.?1.06:1.18;d=(length(vec3(max(abs(p.x-.04)-.96,0.),p.y*up,p.z*1.10))-r)*.62;
 d=smin(d,slab(tri(p.xy,vec2(.26,.10),vec2(-.16,.12),vec2(-.22,.50)),p.z,.012+.02*smoothstep(.5,.1,p.y))-.010,.05);
 d=min(d,slab(tri(p.xy,vec2(-.46,.05),vec2(-.62,.05),vec2(-.66,.17)),p.z,.008)-.008);
 d=min(d,slab(tri(p.xy,vec2(-.74,.02),vec2(-.94,.00),vec2(-1.28,.50)),p.z,.010)-.012);d=min(d,slab(tri(p.xy,vec2(-.76,.00),vec2(-.93,.02),vec2(-1.13,-.34)),p.z,.010)-.010);
 vec3 q=p;q.z=abs(q.z)-.10;float c=cos(.42+w.w),s=sin(.42+w.w);vec2 yz=vec2(c*(q.y+.07)+s*q.z,-s*(q.y+.07)+c*q.z);d=min(d,slab(tri(vec2(q.x,yz.y),vec2(.42,.0),vec2(.10,.0),vec2(-.10,.58)),yz.x,.012)-.012);
 d=min(d,slab(tri(vec2(q.x,yz.y),vec2(-.34,-.02),vec2(-.52,-.02),vec2(-.58,.18)),yz.x,.008)-.008);return d;}
void main(){vec2 u=mix(box.xy,box.zw,v);vec3 ro=B*vec3(u,2.2),rd=B*vec3(0.,0.,-1.);float t=0.,d=1.;for(int i=0;i<44;i++){d=map(ro+rd*t);if(d<.006||t>4.4)break;t+=max(d*.92,.008);}
 if(d>.014){gl_FragColor=vec4(0.);return;}vec3 p=ro+rd*t;vec2 e=vec2(.012,0.);vec3 n=normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx)));
 float z=p.z-wag(p.x),df=max(0.,dot(n,lt)),rim=pow(1.-abs(dot(n,rd)),2.2),bel=smoothstep(.03,-.09,p.y)*step(abs(z),girth(p.x)+.02);
 float L=.20+.66*df*df+.30*df+.20*rim+.22*bel;float fin=step(girth(p.x)*1.03+.012,length(vec2(p.y,z)*vec2(1.,1.)));L=mix(L,.30+.55*df+.22*rim,fin*.7);
 // gills, a line for the mouth, an eye
 float gl=0.;for(int i=0;i<5;i++){float x=.455-float(i)*.052;gl=max(gl,smoothstep(.013,.004,abs(p.x-x-.10*p.y))*step(abs(p.y+.005),.105)*step(.05,abs(z)));}L*=1.-.92*gl*(1.-fin);
 float mo=smoothstep(.016,.005,abs(p.y+.055+.020*jaw-.10*(p.x-.78)))*step(.62,p.x)*step(p.x,.93);L*=1.-.85*mo;float ey=length(vec2(p.x-.735,p.y-.030));L=mix(L,ey<.020?0.:1.35,step(ey,.042)*step(.04,abs(z)));
 gl_FragColor=vec4(clamp(L*.72,0.,1.),bel*.5+rim*.5,clamp(1.-t/4.4,0.,1.),1.);}`;
  // Printing: each cell looks at its four samples, picks a character by weight or by the edge that runs through it, and lets a little light out around it.
  const PRINT = `precision highp float;varying vec2 v;uniform sampler2D s,g;uniform vec2 cell,grid;uniform vec4 fade;uniform float t,day,k,far;uniform vec2 px;uniform vec4 mk[8];
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){vec2 f=gl_FragCoord.xy,c=floor(f/cell),o=fract(f/cell),q=(c+.5)/grid,e=.25/grid;vec4 a=texture2D(s,q+vec2(-e.x,e.y)),b=texture2D(s,q+e),d=texture2D(s,q-e),r=texture2D(s,q+vec2(e.x,-e.y));
 float n=a.a+b.a+d.a+r.a,L=0.,m=0.;if(n>0.){L=(a.r*a.a+b.r*b.a+d.r*d.a+r.r*r.a)/n;m=(a.g*a.a+b.g*b.a+d.g*d.a+r.g*r.a)/n;}
 // light leaking between the characters
 float gw=0.;vec2 u=f/cell/grid;for(int i=0;i<8;i++){float an=float(i)*.785;vec2 w=vec2(cos(an),sin(an))/grid;vec4 x=texture2D(s,u+w*1.3),y=texture2D(s,u+w*2.9);gw+=x.r*x.a*.085+y.r*y.a*.045;}
 float y=1.-f.y/px.y,see=k*mix(1.,smoothstep(fade.x,fade.y,y)*smoothstep(fade.w,fade.z,y),1.);
 // words on the screen come first: the water clears around them
 for(int i=0;i<8;i++){vec2 z=abs(vec2(f.x/px.x,y)-mk[i].xy)-mk[i].zw;float o=length(max(z*px/px.x,0.));see*=mix(.10,1.,smoothstep(.0,.055,o));}
 float ink=0.,hu=h(c+3.1);if(n>.5){float tw=floor(t*1.6+h(c)*9.),rn=h(c+tw*.17*step(.80,h(c+7.)));float id;bool A=a.a>.5,B=b.a>.5,D=d.a>.5,R=r.a>.5;
  if(n>3.5){float lv=clamp(L*7.4-.35+(rn-.5)*.9,0.,6.);id=floor(lv)*6.+floor(h(c*1.7+tw*.31*step(.80,h(c+7.)))*6.);
   float hor=abs((a.r+b.r)-(d.r+r.r)),ver=abs((a.r+d.r)-(b.r+r.r));if(L<.20&&max(hor,ver)>.10)id=42.+(ver>hor?2.:3.);}
  else if(n>2.5)id=42.+((!A||!R)?0.:1.);else if(n>1.5)id=42.+(A&&D||B&&R?2.:A&&B?3.:D&&R?4.:A&&R?1.:0.);else id=42.+((A||R)?0.:1.);
  id=clamp(id,0.,${NG - 1}.);ink=texture2D(g,vec2((id+clamp(o.x,.01,.99))/${NG}.,o.y)).r;L=max(L,.16)+(4.-n)*.05;}
 vec3 ice=mix(vec3(.18,.58,.98),vec3(.42,.90,1.),smoothstep(.10,.42,L+hu*.12)),wh=mix(ice,vec3(.95,.99,1.),smoothstep(.36,.70,L+m*.18+(hu-.5)*.16));wh=mix(wh,vec3(.70,.84,1.),step(.86,hu)*.8);
 if(day>.5){vec3 dk=mix(vec3(.30,.55,.90),vec3(.10,.24,.58),smoothstep(.10,.60,L));float al=ink*(.34+.42*L)*see*mix(1.,.72,far);gl_FragColor=vec4(dk*al,al);return;}
 float br=(.52+.72*L)*mix(1.,.62,far),al=ink*min(1.,br+.12)*see;vec3 col=wh*br*ink*see*1.12;float bl=gw*see*mix(.30,.18,far);col+=vec3(.20,.55,1.)*bl;gl_FragColor=vec4(col,max(al,bl*.55));}`;

  let cv, gl, P = {}, W = 0, H = 0, D = 1, on = false, k = 0, last = 0, t = 0, raf = 0, seen = 16, stage = 1, L = [], fish = [], st = { on: true, day: false, calm: false, dim: .6, fade: [-.2, -.1, 1.1, 1.2] }, lure = null, wakeT = 0;
  const prog = (vs, fs) => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); } gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('sharks', gl.getProgramInfoLog(p), ...gl.getAttachedShaders(p).map((x) => gl.getShaderInfoLog(x))); return null; } const U = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const q = gl.getActiveUniform(p, i).name; U[q] = gl.getUniformLocation(p, q); } return { p, U }; };
  // Two depths of water: the near one is printed in larger type, the far one smaller and dimmer.
  const TYPE = [{ w: 5, h: 7.7, far: 0 }, { w: 3.7, h: 5.7, far: 1 }];
  function atlas(w, h) { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = w * NG; c.height = h; x.fillStyle = '#000'; x.fillRect(0, 0, c.width, h); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${round(h * .98)}px ui-monospace,Menlo,"SF Mono","DejaVu Sans Mono",monospace`; [...GLYPHS].forEach((g, i) => { x.save(); x.beginPath(); x.rect(i * w, 0, w, h); x.clip(); x.fillText(g, i * w + w / 2, h * .54); x.restore(); }); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); soft(gl.LINEAR); return t; }
  const soft = (f) => { for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); };
  function build() { gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false }); if (!gl) return; P = { body: prog(VS, BODY), print: prog(VS, PRINT) }; gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.clearColor(0, 0, 0, 0); W = 0; }
  function size() { const w = cv.clientWidth, h = cv.clientHeight; if (w < 2 || (w === W && h === H && L.length)) return; const was = W; W = w; H = h; D = min(2.6, devicePixelRatio || 1) * stage; cv.width = round(w * D); cv.height = round(h * D); for (const l of L) { gl.deleteTexture(l.tex); gl.deleteTexture(l.at); gl.deleteFramebuffer(l.fb); }
    L = TYPE.map((T) => { const cw = max(4, round(T.w * D)), ch = max(6, round(T.h * D)), gw = Math.ceil(cv.width / cw), gh = Math.ceil(cv.height / ch), tex = gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gw * 2, gh * 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); soft(gl.LINEAR); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { ...T, cw, ch, gw, gh, tex, fb, at: atlas(cw, ch) }; }); if (!was) shoal(); }

  /* ---------- swimming ---------- */
  const TILT = .88, ce = cos(TILT), se = sin(TILT); // the camera looks down at about fifty degrees, so you see backs, fins and the whole curve of a turn
  const shoal = () => { const m = min(W, 760), S = (len, far, x, y, a) => ({ len: len * m, far, x: x * W, y: y * H, a, turn: 0, want: 0, beat: random() * 6, v: 0, dash: 0, bend: 0, roll: 0, pitch: 0, mood: random() * 9, to: null, seed: random() * 50, keen: far ? .4 : 1 }); fish = [S(.62, 0, -.35, .30, .2), S(.46, 0, 1.35, .68, PI - .3), S(.25, 1, .2, .14, .4), S(.21, 1, .85, .46, 2.6), S(.17, 1, .1, .82, -.3)]; if (W > 900) fish.push(S(.5, 0, .5, 1.3, 1.4), S(.24, 1, .6, .3, 3)); };
  const wrap = (a) => atan2(sin(a), cos(a));
  function swim(f, dt) {
    const base = f.len * (f.far ? .34 : .30), edge = f.len * .75; f.mood += dt; f.dash = max(0, f.dash - dt * .62);
    // somewhere to be: a slow wander, a finger, or away from a fright
    if (!f.to || hypot(f.to[0] - f.x, f.to[1] - f.y) < f.len * .55 || f.mood > 14) { f.mood = random() * 6; const out = random() < .28; f.to = out ? [random() < .5 ? -edge * 1.5 : W + edge * 1.5, random() * H] : [W * (.05 + random() * .9), H * (.08 + random() * .84)]; }
    let gx = f.to[0] - f.x, gy = f.to[1] - f.y; if (lure && !f.fear) { const d = hypot(lure[0] - f.x, lure[1] - f.y), w = cl((lure[2] - performance.now()) / 700) * f.keen; if (w > 0) { const side = f.len * .42 * (sin(f.seed) > 0 ? 1 : -1), an = atan2(lure[1] - f.y, lure[0] - f.x) + side / max(d, side); gx = gx * (1 - w) + cos(an) * 300 * w; gy = gy * (1 - w) + sin(an) * 300 * w; } }
    for (const o of fish) if (o !== f && o.far === f.far) { const dx = f.x - o.x, dy = f.y - o.y, d = hypot(dx, dy) || 1, r = (f.len + o.len) * .42; if (d < r) { const p = (1 - d / r) * 260; gx += dx / d * p; gy += dy / d * p; } }
    if (f.fear) { gx = f.fear[0]; gy = f.fear[1]; if ((f.fear[2] -= dt) < 0) f.fear = null; }
    const aim = atan2(gy, gx), off = wrap(aim - f.a), wob = .28 * sin(t * .43 + f.seed) + .16 * sin(t * .91 + f.seed * 2), lim = .85 + f.dash * 2.1; f.want = cl(off * 1.1 + wob, -lim, lim); f.turn += (f.want - f.turn) * (1 - exp(-dt * (1.7 + f.dash * 3)));
    f.a = wrap(f.a + f.turn * dt); const go = base * (1 + f.dash * 3.4 + .18 * sin(t * .37 + f.seed)); f.v += (go - f.v) * (1 - exp(-dt * (1.2 + f.dash * 5))); f.x += cos(f.a) * f.v * dt; f.y += sin(f.a) * f.v * se * dt * 1.0; f.beat += dt * (2.3 + 8.4 * f.v / f.len); const ease = 1 - exp(-dt * 3.2); f.bend += (cl(f.turn, -1.7, 1.7) * .62 - f.bend) * ease; f.roll += (cl(f.turn, -1.6, 1.6) * .42 - f.roll) * ease;
    // gone off one side, it comes back in from another
    const far = edge * 1.7; if (f.x < -far || f.x > W + far || f.y < -far || f.y > H + far) { const s = random(); if (s < .4) { f.x = -edge * 1.3; f.y = H * (.1 + random() * .8); f.a = (random() - .5) * .8; } else if (s < .8) { f.x = W + edge * 1.3; f.y = H * (.1 + random() * .8); f.a = PI + (random() - .5) * .8; } else { f.x = W * random(); f.y = H + edge * 1.3; f.a = -PI / 2 + (random() - .5) * .8; } f.to = [W * (.2 + random() * .6), H * (.15 + random() * .7)]; f.turn = 0; f.mood = 0; }
  }
  function draw(f, l) {
    // The way it faces, how it banks into a turn, and the camera, all in its own coordinates.
    const c = cos(f.a), s = -sin(f.a), F = [c, 0, -s], U0 = [0, 1, 0], S0 = [s, 0, c], r = f.roll, cr = cos(r), sr = sin(r), U = U0.map((v, i) => v * cr + S0[i] * sr), S = S0.map((v, i) => v * cr - U0[i] * sr), R = [1, 0, 0], V = [0, ce, -se], Z = [0, se, ce], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], col = (v) => [dot(v, F), dot(v, U), dot(v, S)], q = f.len / 2.15, b = 1.42, x0 = f.x - b * q, x1 = f.x + b * q, y0 = H - f.y - b * q, y1 = H - f.y + b * q; if (x1 < 0 || x0 > W || y1 < 0 || y0 > H) return null;
    const N = P.body.U, X = l.gw * l.cw / D, Y = l.gh * l.ch / D; gl.uniform4f(N.q, x0 / X * 2 - 1, y0 / Y * 2 - 1, x1 / X * 2 - 1, y1 / Y * 2 - 1); gl.uniform4f(N.box, -b, -b, b, b); gl.uniformMatrix3fv(N.B, false, [...col(R), ...col(V), ...col(Z)]); gl.uniform4f(N.w, f.beat, .55 + min(.65, f.v / f.len * .8), -f.bend, .13 * sin(f.beat * .33 + f.seed)); const li = col([-.42, .80, .42]), n = hypot(...li); gl.uniform3f(N.lt, li[0] / n, li[1] / n, li[2] / n); gl.uniform1f(N.jaw, f.dash); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); return [x0, y0, x1, y1];
  }
  // Where there are words with nothing behind them.
  let mk = new Float32Array(32), mkAt = 0; const masks = (ms) => { if (ms - mkAt > 420) { mkAt = ms; mk.fill(0); for (let j = 0; j < 8; j++) mk[j * 4] = -9; const box = cv.getBoundingClientRect(); let i = 0; for (const e of document.querySelectorAll(st.clear || '#none')) { const r = e.getBoundingClientRect(); if (i > 7 || !r.width || r.bottom < 0 || r.top > H) continue; let w = r.width; if (e.firstElementChild && e.id === 'line') { let a = 1e9, b = 0; for (const c of e.children) { const q = c.getBoundingClientRect(); a = min(a, q.left); b = max(b, q.right); } if (b > a) w = b - a; } mk.set([(r.x + r.width / 2 - box.x) / W, (r.y + r.height / 2 - box.y) / H, w / 2 / W, r.height / 2 / H], i++ * 4); } } return mk; };
  function tick(ms) {
    raf = requestAnimationFrame(tick); const raw = ms - last, dt = min(.05, raw / 1000 || .016); last = ms; if (!gl || gl.isContextLost() || document.hidden) return; const goal = st.on ? st.dim : 0; k += (goal - k) * (1 - exp(-dt * 3)); if (k < .008 && goal === 0) { if (on) { on = false; cv.style.visibility = 'hidden'; } return; } if (!on) { on = true; cv.style.visibility = ''; }
    size(); if (!L.length || !P.body || !P.print) return; if (raw < 200) seen += (raw - seen) * .03; if (seen > 27 && stage > .67 && ms > 6000) { if (!st.lock) { stage = stage > .9 ? .8 : .66; W0(); } seen = 16; }
    const sp = st.calm ? .25 : 1; t += dt * sp; for (const f of fish) swim(f, dt * sp);
    // they part the water as they go
    if (!st.calm && window.Light?.wake && ms > wakeT) { wakeT = ms + 70; for (const f of fish) if (!f.far && f.x > 0 && f.x < W && f.y > 0 && f.y < H) { const z = f.len * .5; Light.wake(f.x - cos(f.a) * z, f.y - sin(f.a) * z * se, f.len * .075, .016 * (1 + f.dash * 2.4) * sin(f.beat)); } }
    if (st.half && (tick.n = !tick.n)) return;
    gl.disable(gl.BLEND); gl.useProgram(P.body.p); const part = L.map((l) => { gl.bindFramebuffer(gl.FRAMEBUFFER, l.fb); gl.viewport(0, 0, l.gw * 2, l.gh * 2); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); let B = null; for (const f of fish.filter((f) => f.far === l.far).sort((a, b) => a.len - b.len)) { const q = draw(f, l); if (q) B = B ? [min(B[0], q[0]), min(B[1], q[1]), max(B[2], q[2]), max(B[3], q[3])] : q; } return B; });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(P.print.p); const N = P.print.U; for (const i of [1, 0]) { const l = L[i], B = part[i]; if (!B) continue; const m = 26; gl.uniform4f(N.q, (B[0] - m) / W * 2 - 1, (B[1] - m) / H * 2 - 1, (B[2] + m) / W * 2 - 1, (B[3] + m) / H * 2 - 1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, l.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, l.at); gl.uniform1i(N.s, 0); gl.uniform1i(N.g, 1); gl.uniform2f(N.cell, l.cw, l.ch); gl.uniform2f(N.grid, l.gw, l.gh); gl.uniform4f(N.fade, ...st.fade); gl.uniform1f(N.t, t); gl.uniform1f(N.day, st.day ? 1 : 0); gl.uniform1f(N.k, k); gl.uniform1f(N.far, l.far); gl.uniform2f(N.px, cv.width, cv.height); gl.uniform4fv(N['mk[0]'], masks(ms)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.activeTexture(gl.TEXTURE0);
  }
  const W0 = () => { W = W || 1; H = -1; };
  /* ---------- you ---------- */
  // A tap scares whoever is close, and the rest come to see what it was. A finger that stays down leads them.
  const splash = (x, y) => { if (!on || st.calm) return; for (const f of fish) { const dx = f.x - x, dy = f.y - y, d = hypot(dx, dy), r = f.len * .62 + 40; if (d < r) { const side = wrap(atan2(dy, dx) - f.a) > 0 ? 1 : -1, a = f.a + side * 1.1; f.fear = [cos(a) * 200, sin(a) * 200, .75]; f.dash = 1; } } lure = [x, y, performance.now() + 2600]; }, follow = (x, y) => { if (on && !st.calm) lure = [x, y, performance.now() + 1500]; };
  return { start(c) { cv = c; cv.style.visibility = 'hidden'; cv.addEventListener('webglcontextlost', (e) => e.preventDefault()); cv.addEventListener('webglcontextrestored', () => { L = []; build(); }); build(); if (gl) raf = requestAnimationFrame(tick); }, set(x) { Object.assign(st, x); }, splash, follow, _: { fish: () => fish, k: (v) => { k = v; }, st } };
})();

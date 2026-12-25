/* The living background: pools of color that flow through each other behind whoever is on stage, breathe, and send out slow waves.
   One small shader paints it at a fraction of the screen's size and the phone smooths it up, so it costs almost nothing. At night the light line runs through it. */
(() => {
  // Neighboring colors only, so they melt into each other instead of turning grey. Each set slowly trades places with itself.
  const SETS = { o: [[.60, .70, 1], [.80, .68, 1], [1, .72, .86], [.62, .86, 1]], claude: [[1, .66, .40], [1, .56, .52], [1, .82, .48], [1, .70, .72]], chatgpt: [[.38, .88, .80], [.50, .82, 1], [.62, .94, .78], [.44, .90, .96]], grok: [[.62, .60, 1], [.82, .62, 1], [.54, .74, 1], [.96, .66, .94]] };
  const V = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const HEAD = `precision highp float;uniform vec2 res;uniform vec2 at;uniform float t,lv,size,s,y,a_;uniform vec3 c[4];uniform sampler2D sea;uniform vec3 mono;
float n1(vec2 p){return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5);}
float wave(float r,float k,float w){float d=(r-k*1.75)/w;return exp(-d*d)*smoothstep(0.,.12,k)*(1.-k)*(1.-k);}
vec4 pool(vec2 uv){
 float m=min(res.x,res.y);vec4 sw=texture2D(sea,uv);vec2 gr=sw.gb-.5;vec2 p=(uv-at)*res/m/size,q=p;p-=gr*.55;
 p+=.17*sin(p.yx*vec2(2.7,2.3)+vec2(t*.43,-t*.37));p+=.10*sin(p.yx*vec2(5.1,4.3)+vec2(-t*.61,t*.53)+1.7);
 float br=.5+.5*sin(t*1.3+.4*sin(t*.31)),r=length(q);vec3 o=vec3(0.);float w=0.;
 vec2 e0=vec2(.34*sin(t*.41),.24*cos(t*.33)),e1=vec2(-.36*cos(t*.29+1.),.30*sin(t*.47)),e2=vec2(.30*cos(t*.37+2.),-.34*sin(t*.31+1.)),e3=vec2(-.28*sin(t*.35+3.),-.26*cos(t*.43));
 float w0=exp(-dot(p-e0,p-e0)*5.2),w1=exp(-dot(p-e1,p-e1)*5.8),w2=exp(-dot(p-e2,p-e2)*5.6),w3=exp(-dot(p-e3,p-e3)*6.4);
 float wc=(.55+.65*br)*exp(-r*r*(8.5-3.*br));w=w0+w1+w2+w3+wc;vec4 k=vec4(w0+wc*.5,w1+wc*.4,w2,w3)+.002;k*=k;o=(c[0]*k.x+c[1]*k.y+c[2]*k.z+c[3]*k.w)/(k.x+k.y+k.z+k.w);
 float a=(1.-exp(-w*1.9))*exp(-r*r*(1.75-.65*br-.6*lv))*(.74+.26*br);
 a+=.42*wave(r,fract(t*.14),.15)+.42*wave(r,fract(t*.14+.5),.15);
 a+=.42*sw.a*step(.02,sw.a);a*=smoothstep(0.,.13,uv.y);
 return vec4(o,clamp(a,0.,1.));}`;
  const DAY = HEAD + `void main(){vec2 uv=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/res;vec4 k=pool(uv);vec3 o=mix(vec3(.972,.972,.978),k.rgb,k.a*.9*s);vec2 gw=texture2D(sea,uv).gb-.5;o+=(gw.x*.35-gw.y*.75)*.13;o+=(n1(gl_FragCoord.xy)-.5)/255.;gl_FragColor=vec4(o,1.);}`;
  // Night: almost black water. A fine dither, a few points across, draws slow swells rolling in from the top to the bottom of the screen.
  // The surface underneath is a real little simulation (below), so a touch spreads, crosses other ripples, bounces off the sides and dies away.
  const NIGHT = `precision highp float;uniform vec2 res,at;uniform float t,lv,s,y,dp,lat,seed,ang,cp,pat,flow,bar_;uniform vec3 mono,tint;uniform vec4 bar;uniform sampler2D sea;
float n1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
vec3 hue(float h){h=fract(h)*6.;vec3 a=vec3(.47,.27,1.),b=vec3(.93,.25,.74),c=vec3(1.,.42,.36),d=vec3(1.,.70,.27),e=vec3(.16,.83,.72),g=vec3(.20,.52,1.);float k=smoothstep(0.,1.,fract(h));return h<1.?mix(a,b,k):h<2.?mix(b,c,k):h<3.?mix(c,d,k):h<4.?mix(d,e,k):h<5.?mix(e,g,k):mix(g,a,k);}
float b2(vec2 a){a=floor(a);return fract(a.x*.5+a.y*a.y*.75);}
float b8(vec2 a){return (b2(a*.25)*.25+b2(a*.5))*.25+b2(a);}
float crest(float p){float v=fract(p*.15915);return v*v*(.35+.65*v)*(1.-smoothstep(.80,1.,v));} // a long soft back and a crisp front, facing down the screen
void main(){vec2 F=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y),f=F/dp,R=res/dp;float m=min(R.x,R.y);vec2 q=(f-.5*R)/m,uv=f/R;
 // one dither point: everything inside it is judged at its middle, so the screen stays perfectly even while the water moves beneath
 float diag=step(1.5,mod(pat,3.));vec2 k=mix(F,vec2(F.x+F.y,F.x-F.y+res.y)*.7071,diag)/cp,id=floor(k),c=abs(fract(k)-.5),kc=(id+.5)*cp,Fc=mix(kc,vec2(kc.x+kc.y-res.y*.7071,kc.x-kc.y+res.y*.7071)*.7071,diag);
 vec4 w=texture2D(sea,Fc/res);vec2 g=w.gb-.5,o_=(Fc/dp-.5*R)/m;float ca=cos(ang),sa=sin(ang);vec2 u=mat2(ca,-sa,sa,ca)*o_+g*.16;u.y-=flow;
 float bend=.62*sin(u.x*1.9+t*.10+seed*6.)+.30*sin(u.x*4.3-t*.16+seed*11.)+.10*sin(u.x*9.1+t*.23),set_=.5+.5*sin(u.y*1.5-t*.13+sin(u.x*1.3+t*.05)*1.2);
 float sw=crest(u.y*11.-t*.78+bend*2.1)*.95+crest(u.y*18.+u.x*2.2-t*1.05+bend*3.+1.7)*.42+crest(u.y*31.-u.x*3.4-t*1.5+bend*4.)*.20;sw=min(1.,sw*(.42+.72*set_));
 float dip=(g.x*.45-g.y)*3.4,lit=.045+sw*lat*.95+clamp(dip,-.5,.95)*(.45+.55*lat)+w.a*.42,th=.03+.50*b8(id),on=smoothstep(th-.16,th+.30,lit),rad=mix(.20,.50,on),aa=.55/cp,d=pat<2.5?length(c):max(c.x,c.y)*1.05;
 float dot_=smoothstep(rad+aa,rad-aa,d)*(.06+on*.94);vec3 col=mix(hue(seed+o_.x*.30+o_.y*.24+t*.013+sw*.12),mono*1.15,.38*step(.01,mono.r+mono.g+mono.b));col=mix(col,tint,clamp(w.a*1.4,0.,.7));
 vec3 o=vec3(.0125,.0125,.0195)+col*(.010+.050*sw*lat)*s+col*dot_*(.13+.26*lat*(.35+.65*sw)+.24*clamp(dip,0.,1.)+.12*w.a)*s;
 // light behind whoever is on stage, breathing
 vec2 z=(f-at)/m;float l2=dot(z,z),br=.5+.5*sin(t*1.1+.4*sin(t*.3));vec3 hc=mix(hue(seed+z.x*.55+z.y*.38+.08*sin(t*.23)+t*.017),mono*1.2,.45*step(.01,mono.r+mono.g+mono.b));o+=hc*(exp(-l2*(11.-3.*br))*.17+exp(-l2*3.2)*.055)*s*(1.+lv);
 // rainbow rising from the bottom edge
 float x=(uv.x-.5)*min(1.6,R.x/R.y*2.2),up=(1.-uv.y)*R.y/m,arch=.055+.10*exp(-x*x*7.)*(1.+.5*sin(t*.5))+lv*.16,col1=.55+.45*sin(x*9.+t*.33+1.4*sin(x*4.-t*.21));vec3 hb=hue(seed+x*.8+.08*sin(t*.4)+t*.02);
 o+=hb*(exp(-up/(arch*(1.1+col1)))*.30+exp(-pow(max(up-arch*.45,0.)/(arch*.35),2.))*.05)*y*s;
 // the message bar: a rainbow edge with one bright light travelling round it
 if(bar_>.01){vec2 bp=f-bar.xy,bd=abs(bp)-bar.zw+24.;float sd=length(max(bd,0.))+min(max(bd.x,bd.y),0.)-24.,o1=max(sd,0.),an=atan(bp.y/bar.w,bp.x/bar.z)*.15915,hd=fract(an-t*.075),h2d=fract(hd+.5),tail=pow(hd,3.2)*(1.-smoothstep(.86,1.,hd))*1.35+.65*pow(h2d,4.)*(1.-smoothstep(.84,1.,h2d))*1.3;vec3 bh=hue(an+seed+t*.03);
  float e=(.16+tail*(.95+.5*lv))*bar_,line=exp(-o1*o1/1.1)*step(-1.5,sd),halo=exp(-o1/7.)*.42+exp(-o1/26.)*.24;o+=(bh*halo+mix(bh,vec3(1.),.42)*line*.8)*e*step(-1.5,sd);}
 o+=(n1(gl_FragCoord.xy+fract(t)*37.)-.5)/150.;gl_FragColor=vec4(o,1.);}`;
  const now = { y: .25, a: .5, s: 0, lv: 0, size: 1, c: [0, 0, 0], at: null, cols: SETS.o.map((x) => [...x]), rate: 1, day: 1 }, to = { ...now, s: 1, who: 'o', day: 1 };
  let cv, gl, P = {}, last = 0, seen = 0, slow = 16, t = Math.random() * 500, n = 0, W = 1, H = 1, fine = 1, flow = 0, push = 0, sceneAt = 0, swap = 0, lit = 0, lat = 0; const names = ['res', 'at', 't', 'lv', 'size', 's', 'y', 'a_', 'c', 'mono', 'dp', 'lat', 'seed', 'ang', 'cp', 'pat', 'flow', 'bar', 'bar_', 'sea', 'tint'];
  /* ---------- the water ---------- */
  // Height and speed for every point of a coarse grid, stepped the way a thin sheet of water moves. A few thousand points, so it costs almost nothing.
  let gw = 0, gh = 0, hi, sp_, vis, px, ink, cs = 6, owed = 0, tex = null, quiet = 1, drip = 3; const tint = [.6, .5, 1], tintTo = [.6, .5, 1];
  function pond() { cs = Math.max(W, H) / 132; const a = Math.max(8, Math.round(W / cs)), b = Math.max(8, Math.round(H / cs)); if (a === gw && b === gh) return; gw = a; gh = b; hi = new Float32Array(a * b); sp_ = new Float32Array(a * b); vis = new Float32Array(a * b); ink = new Float32Array(a * b); px = new Uint8Array(a * b * 4); tex = null; }
  function dent(x, y, rad, amt, dye = 0) { if (!gw) return; const cx = x / cs, cy = y / cs, q = Math.max(1.3, rad / cs), n0 = Math.ceil(q * 2.6); for (let j = Math.max(0, Math.floor(cy - n0)); j <= Math.min(gh - 1, cy + n0); j++) for (let i = Math.max(0, Math.floor(cx - n0)); i <= Math.min(gw - 1, cx + n0); i++) { const d = ((i - cx) ** 2 + (j - cy) ** 2) / (q * q), g = Math.exp(-d), k = j * gw + i; sp_[k] += amt * g * (1 - d * .55); ink[k] = Math.min(1, ink[k] + dye * g); } quiet = 0; }
  function flowOn(dt) {
    owed = Math.min(owed + dt, .05); const h = 1 / 150, c2 = Math.min(.24, (430 / cs * h) ** 2), damp = Math.exp(-h * 1.15); let peak = 0;
    while (owed >= h) { owed -= h; if (quiet > 60) continue; for (let j = 0; j < gh; j++) { const o = j * gw, u = j ? -gw : 0, d = j < gh - 1 ? gw : 0; for (let i = 0; i < gw; i++) { const k = o + i; const l = hi[k + u] + hi[k + d] + hi[i ? k - 1 : k] + hi[i < gw - 1 ? k + 1 : k] - 4 * hi[k]; sp_[k] = (sp_[k] + l * c2) * damp; vis[k] = l; } } for (let k = 0; k < hi.length; k++) hi[k] += sp_[k] + vis[k] * .035; }
    if (quiet > 60) return; const fade = Math.exp(-dt * 1.5); for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const k = j * gw + i, p = k * 4, x = hi[i < gw - 1 ? k + 1 : k] - hi[i ? k - 1 : k], y = hi[j < gh - 1 ? k + gw : k] - hi[j ? k - gw : k], a = Math.abs(x) + Math.abs(y); if (a > peak) peak = a; ink[k] = Math.max(0, ink[k] * fade - dt * .04); ink[k] = ink[k] < .004 ? 0 : ink[k]; px[p] = 128 + Math.max(-127, Math.min(127, hi[k] * 90)); px[p + 1] = 127.5 + Math.max(-127, Math.min(127, x * 330)); px[p + 2] = 127.5 + Math.max(-127, Math.min(127, y * 330)); px[p + 3] = Math.min(255, ink[k] * 255); }
    quiet = peak < .0025 ? quiet + 1 : 0; for (let i = 0; i < 3; i++) tint[i] += (tintTo[i] - tint[i]) * (1 - Math.exp(-dt * 7));
  }
  function pour() { gl.activeTexture(gl.TEXTURE0); if (!tex) { tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); for (let i = 0; i < px.length; i += 4) { px[i] = px[i + 1] = px[i + 2] = 127; px[i + 3] = 0; } } else if (quiet > 62) return void gl.bindTexture(gl.TEXTURE_2D, tex); else gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gw, gh, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); }
  // Every visit gets its own world: another spark, another angle, other colors. Never the same one twice in a row.
  const PATS = 4, KEEP = 'os.scene', DAYS = [SETS.o, [[1, .74, .80], [.98, .82, .62], [.78, .70, 1], [.66, .84, 1]], [[.56, .90, .86], [.62, .78, 1], [.80, .74, 1], [.74, .94, .74]], [[1, .78, .58], [1, .68, .80], [.74, .72, 1], [.62, .88, .98]]];
  let scene = null; const deal = () => { let was = -1; try { was = +(localStorage.getItem(KEEP) ?? -1); } catch { /* private */ } let p = Math.floor(Math.random() * PATS); if (p === was) p = (p + 1 + Math.floor(Math.random() * (PATS - 1))) % PATS; try { localStorage.setItem(KEEP, p); } catch { /* private */ } return { pat: p, ang: (Math.random() - .5) * .62, cell: 2.7 + Math.random() * .6, seed: Math.random(), day: DAYS[(p + Math.floor(Math.random() * 2)) % 4] }; };
  let bar = [0, 0, 0, 0], barSeen = 0, barEl = null; const seeBar = (ms) => { if (ms > (window.Light.look || 0) && n % 24) return; barEl ||= document.getElementById('bar'); const b = barEl?.getBoundingClientRect(), c = cv.getBoundingClientRect(); if (b?.width) bar = [b.x - c.x + b.width / 2, b.y - c.y + b.height / 2, b.width / 2, b.height / 2]; };
  function program(src) {
    const p = gl.createProgram(); for (const [k, x] of [[gl.VERTEX_SHADER, V], [gl.FRAGMENT_SHADER, src]]) { const h = gl.createShader(k); gl.shaderSource(h, x); gl.compileShader(h); gl.attachShader(p, h); }
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('background', gl.getProgramInfoLog(p)); return null; } const U = {}; for (const k of names) U[k] = gl.getUniformLocation(p, k); return { p, U };
  }
  function build() { P = {}; tex = null; gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false }); if (!gl) return; gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); }
  // windows in motion come first: the color waits a beat while one opens
  function tick(ms) {
    requestAnimationFrame(tick); if (!gl || document.hidden || gl.isContextLost()) return; n++; slow += (Math.min(60, ms - seen) - slow) * .08; seen = ms; if (ms < (window.Light.busy || 0) || (slow > 21 && (to.day || fine < .6) && n % 2)) return; if (!to.day && slow > 21 && fine > .55 && ms > lit) { fine *= .8; lit = ms + 1500; slow = 16; } if (W < 2 || n % 40 === 0) { W = cv.clientWidth; H = cv.clientHeight; if (W > 1) pond(); } if (W < 2) return; if (ms < (window.Light.easy || 0) && n % 2) return; // half pace while something flies across
    const dt = Math.min(.06, (ms - last) / 1000 || .016), e = (r) => 1 - Math.exp(-dt * r), k = e(3.6); last = ms; now.rate += ((to.rate || 1) - now.rate) * e(2); t += dt * (window.Light.calm ? .12 : now.rate * 1.35); scene ||= deal(); if (!sceneAt) sceneAt = ms; if (swap === 0 && ms - sceneAt > 210e3) swap = 1; // left open, it still moves on every few minutes
    if (swap === 1) { lat -= dt / 1.1; if (lat <= 0) { lat = 0; scene = deal(); sceneAt = ms; swap = 0; now.fast = 2; } } else lat = Math.min(1, lat + dt / 1.8); push *= Math.exp(-dt * 3); flow += push * dt; if (!window.Light.calm && (drip -= dt) < 0) { drip = 5 + Math.random() * 6; dent(Math.random() * W, Math.random() * H * .8, 16, .05); } flowOn(dt); // even untouched, now and then something stirs below
    for (const q of ['y', 'a', 's', 'size']) now[q] += (to[q] - now[q]) * k; now.lv += ((to.lv || 0) - now.lv) * Math.min(1, dt * 14); const at = to.at || [W / 2, H * .25]; now.at ||= [...at]; for (let i = 0; i < 2; i++) now.at[i] += (at[i] - now.at[i]) * k;
    const set = !to.who || to.who === 'o' ? scene.day : SETS[to.who], turn = Math.floor(t / 7), quick = now.who !== to.who ? (now.who = to.who, now.fast = 1.2) : now.fast = Math.max(0, (now.fast || 0) - dt); for (let i = 0; i < 4; i++) { const x = set[(i + turn) % 4]; for (let j = 0; j < 3; j++) now.cols[i][j] += (x[j] - now.cols[i][j]) * e(quick > 0 ? 4.2 : .55); } for (let i = 0; i < 3; i++) now.c[i] += (to.c[i] - now.c[i]) * k;
    const key = to.day ? 'day' : 'night', r = P[key] ||= program(to.day ? DAY : NIGHT); if (!r) return; const tall = to.day ? 200 : Math.round(H * Math.min(2, devicePixelRatio || 1) * fine), h = Math.min(1720, tall), w = Math.max(1, Math.round(W / H * h)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const U = r.U; gl.useProgram(r.p); gl.viewport(0, 0, w, h); gl.uniform2f(U.res, w, h); gl.uniform1f(U.t, t % 6000); gl.uniform1f(U.lv, now.lv); gl.uniform1f(U.s, now.s); gl.uniform3f(U.mono, ...now.c); pour(); gl.uniform1i(U.sea, 0);
    if (to.day) { gl.uniform2f(U.at, now.at[0] / W, now.at[1] / H); gl.uniform1f(U.size, now.size); gl.uniform1f(U.y, now.y); gl.uniform1f(U.a_, now.a); gl.uniform3fv(U.c, now.cols.flat()); }
    else { seeBar(ms); now.lat = (now.lat ?? .8) + ((to.lat ?? .8) - (now.lat ?? .8)) * k; now.bar = (now.bar || 0) + ((to.bar || 0) - (now.bar || 0)) * k; now.up = (now.up ?? 1) + ((to.up ?? 1) - (now.up ?? 1)) * k; 
      gl.uniform2f(U.at, ...now.at); gl.uniform1f(U.dp, h / H); gl.uniform1f(U.y, now.up); gl.uniform1f(U.lat, lat * now.lat); gl.uniform1f(U.seed, scene.seed); gl.uniform1f(U.ang, scene.ang + .06 * Math.sin(t * .04)); gl.uniform1f(U.cp, Math.max(3, Math.round(scene.cell * h / H))); gl.uniform1f(U.pat, scene.pat); gl.uniform1f(U.flow, flow); gl.uniform4f(U.bar, ...bar); gl.uniform1f(U.bar_, now.bar); gl.uniform3f(U.tint, ...tint); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  window.Light = { busy: 0, easy: 0, calm: false, bloom() { now.s = 0; now.size = .25; }, ripple(x, y, who, force = 1) { x ??= now.at?.[0] ?? 0; y ??= now.at?.[1] ?? 0; const h = Math.random() * 6.28; ({ claude: [1, .5, .16], chatgpt: [.1, .9, .74], grok: [.52, .42, 1] }[who] || [0, 2.09, 4.19].map((a) => .55 + .45 * Math.cos(h + a))).forEach((v, i) => { tintTo[i] = v; }); dent(x, y, 21, -.42 * force, .5 * force); },
    // A finger pulled through the water leaves a wake: pushed up in front, hollow behind.
    stir(x, y, dx, dy) { const l = Math.hypot(dx, dy); if (l < 1) return; const k = Math.min(1, l / 26), nx = dx / l * 9, ny = dy / l * 9; dent(x + nx, y + ny, 21, .075 * k, .05 * k); dent(x - nx, y - ny, 21, -.075 * k); }, warm() { try { if (gl) P[to.day ? 'day' : 'night'] ||= program(to.day ? DAY : NIGHT); } catch { /* next frame does it */ } }, fresh() { if (scene) swap = 1; }, nudge(v) { push = Math.max(-1.6, Math.min(1.6, push + v)); }, _scene: (x) => { if (x) Object.assign(scene, x); return scene; }, set(p) { Object.assign(to, p); }, start(c) { cv = c; cv.addEventListener('webglcontextlost', (e) => e.preventDefault()); cv.addEventListener('webglcontextrestored', build); build(); requestAnimationFrame(tick); } };
})();

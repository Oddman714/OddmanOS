/* The front door: a ring of light over a slow, breathing gradient. It opens as a soft square, rounds itself into a circle, turns green when you are in,
   then flies back into the distance and becomes O. One shader draws all of it at the screen's own sharpness. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
  const FRAG = `precision highp float;uniform vec2 res,at;uniform float t,R,n,px,bg,fill,rg,line,hit,day,look,trail;uniform vec3 G,fin,str;uniform vec4 tr[9];
vec3 hue(float h){h=fract(h)*6.;vec3 a=vec3(.47,.27,1.),b=vec3(.93,.25,.74),c=vec3(1.,.42,.36),d=vec3(1.,.70,.27),e=vec3(.16,.83,.72),g=vec3(.20,.52,1.);float k=smoothstep(0.,1.,fract(h));return h<1.?mix(a,b,k):h<2.?mix(b,c,k):h<3.?mix(c,d,k):h<4.?mix(d,e,k):h<5.?mix(e,g,k):mix(g,a,k);}
float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y);}
float edge(vec2 p,float e){vec2 a=abs(p)+1e-4;float m=max(a.x,a.y);vec2 b=a/m;float f=m*pow(pow(b.x,e)+pow(b.y,e),1./e);vec2 g=pow(a/f,vec2(e-1.));return (f-1.)/max(length(g),.6);}
void main(){vec2 f=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y),uv=f/res,p=(f-at)/R;p=vec2(dot(p,str.xy),dot(p,vec2(-str.y,str.x)))/vec2(str.z,1./str.z);p=vec2(p.x*str.x-p.y*str.y,p.x*str.y+p.y*str.x);float mn=min(res.x,res.y),pulse=.5+.5*sin(t*1.25+.5*sin(t*.33)),d=edge(p,n),w=1./R;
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
 float wide=.050+.30*smoothstep(-.12,.80,p.y),fall=smoothstep(-.20,.10,p.y)*(1.-.45*smoothstep(.15,1.15,p.y)),pour=exp(-pow(min(abs(ds-.045)/wide,9.),1.8))*fall*(.50+.17*pulse)*lean;
 float glow=exp(-o/.032)*.40*(1.-low)+exp(-os/mix(.17,.34,low))*(.30+.15*pulse+.06*low)*mix(1.,lean,low)+pour*.8+touch*.35*exp(-o/.2);
 vec3 lit=room*(1.-.25*exp(-o/.3))+G*glow*(1.+.45*hit)+G*.30*pour*pour;
 // inside: near black, with a slow ribbon of the same light turning in it
 float in_=smoothstep(.02,-.02,d),an=t*.16,ca=cos(an),sa=sin(an);vec2 r=mat2(ca,-sa,sa,ca)*p;float rib=exp(-pow((r.x+.36*sin(r.y*2.7+t*.23))/(.29+.07*pulse),2.))*smoothstep(1.06,.36,length(p)),din=min(d,0.),rim=exp(din/.045)*.40*(1.-low)+exp(din/.13)*(.20+.10*pulse)*(1.-.6*low);
 vec3 grey=mix(G,vec3(dot(G,vec3(.33))),.45),dark=G*.045+vec3(.034,.006,.016)*smoothstep(.5,-.8,r.x)*(1.-rib)+(grey*.36+.03)*rib+G*rim+G*touch*.16;
 vec3 c=mix(mix(lit,dark,in_),mix(dark,lit,smoothstep(-.50,.26,ds)),low);
 // a wave leaves the ring with every digit
 float wv=exp(-pow((d-(1.-hit)*1.25)/.09,2.))*hit*hit*step(0.,d);c+=G*wv*.55;
 // the line itself, which later tips over and becomes his ring
 float L0=0.,cr=cos(.40*rg),sr=sin(.40*rg);vec2 e=mat2(cr,-sr,sr,cr)*p;e/=vec2(mix(1.,1.52,rg),mix(1.,.40,rg));float dl=rg>0.?edge(e,mix(n,2.,min(1.,rg*3.)))*mix(1.,.62,rg):d,top=mix(1.-smoothstep(-.34,.06,p.y),1.,smoothstep(0.,.35,rg)),hide=smoothstep(.3,.8,rg)*step(e.y,0.)*in_;
 float lw=w*px*(.95+.3*hit)+.030*rg,core=exp(-pow(dl/lw,2.)),halo=exp(-abs(dl)/(lw*4.2))*.42,L=(core+halo*(1.-rg*.7))*top*line*(1.-hide);
 vec3 lc=mix(mix(vec3(1.),G+.5,.35-.35*core),day>.5?vec3(.13,.13,.21):vec3(.30,.31,.42),smoothstep(.15,.9,rg));
 float far=length(q),gone=smoothstep(0.,.55,bg*1.55-.0-(1.-clamp(far*.8,0.,1.))*(1.-bg)*.75),A=mix(gone,fill,in_);
 float air=(1.-in_)*(1.-gone)*clamp(glow*.55,0.,1.)*look;vec3 col=c*A+G*1.15*air;float al=A+air;

 // what he leaves behind him in flight: a ribbon of light in every color, thinning out
 if(trail>.01){float ta=0.;vec3 tc=vec3(0.);for(int i=0;i<8;i++){vec2 a=tr[i].xy,b=tr[i+1].xy-a,z=f-a;float h=clamp(dot(z,b)/max(dot(b,b),1.),0.,1.),k=(float(i)+h)/8.,l=length(z-b*h)/max(1.,mix(tr[i].z,tr[i+1].z,h)*(.74-.56*k)),e=exp(-l*l*1.6)*(1.-k)*(1.-k);if(e>ta){ta=e;tc=hue(k*.75+t*.12);}}ta*=trail*(1.-in_);col=mix(col,tc,ta*.82)*1.;col+=vec3(1.)*ta*ta*.18;al=al+(1.-al)*ta*.82;}
 L=clamp(L,0.,1.);col=col*(1.-L)+lc*L;al=al*(1.-L)+L;col+=(h1(gl_FragCoord.xy+fract(t)*61.)-.5)/170.*al;gl_FragColor=vec4(clamp(col,0.,1.),clamp(al,0.,1.));}`;
  const HUE = { base: [.26, .45, .78], ok: [.20, .60, .42], bad: [.86, .30, .34] };
  let root, cv, gl, P, U, on = false, raf = 0, last = 0, t = 30 + Math.random() * 60, S, mood = 'base', shape = 0, big = 0, fly = null, res = null, slow = 16, q = 1, wait = 0, pend = null, layout = null, touch = false, padOn = false;
  const spring = (o, to, k, d, dt) => { for (let i = 0; i < 2; i++) { const h = dt / 2; o.s += ((to - o.v) * k - o.s * d) * h; o.v += o.s * h; } return o.v; }, s0 = (v) => ({ v, s: 0 });
  function place() { const W = root.clientWidth, H = root.clientHeight, pad = padOn, r = pad ? Math.min(W * .40, H * .222, 260) : Math.min(W * .43, H * .37, 330); layout = { W, H, R: r * (big ? 1 : .88), x: W / 2, y: pad ? Math.max(r + 58, H * .315) : H * .47 }; }
  function build() {
    gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false }); if (!gl) return false; const p = gl.createProgram(); for (const [k, x] of [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [gl.FRAGMENT_SHADER, FRAG]]) { const h = gl.createShader(k); gl.shaderSource(h, x); gl.compileShader(h); gl.attachShader(p, h); }
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('front door', gl.getProgramInfoLog(p)); return false; } gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    U = {}; for (const k of ['res', 'at', 't', 'R', 'n', 'px', 'bg', 'fill', 'rg', 'line', 'hit', 'day', 'look', 'G', 'trail', 'fin', 'str', 'tr']) U[k] = gl.getUniformLocation(p, k); P = p; return true;
  }
  function size() { const W = root.clientWidth, H = root.clientHeight, d = Math.min(Math.min(3, devicePixelRatio || 1), Math.sqrt(2.6e6 / (W * H))) * q, w = Math.round(W * d), h = Math.round(H * d); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } return w / W; }
  function frame(ms) {
    if (!on) return; raf = requestAnimationFrame(frame); if (document.hidden) { last = ms; return; } const raw = ms - last, dt = Math.min(.034, raw / 1000 || .016); last = ms; t += dt; draw(dt, ms);
    if (raw < 120) slow += (raw - slow) * .06; if (slow > 23 && ms > wait && q > .7 && !fly) { q *= .82; wait = ms + 900; slow = 16; } // a tired phone gets a softer picture, never a slower one
  }
  const LAND = 3.15, WHEEL = [[.47, .27, 1], [.93, .25, .74], [1, .42, .36], [1, .70, .27], [.16, .83, .72], [.20, .52, 1]], SPEC = (h, i) => { h = ((h % 1) + 1) % 1 * 6; const a = Math.floor(h), k = h - a; return mix(WHEEL[a % 6][i], WHEEL[(a + 1) % 6][i], k); };
  // The long way home: a breath in, far away, once around the whole screen, close past your face, and down into place.
  function route([x, y, r], T, L) {
    const w = Math.min(L.W, 860) / 2, cx = L.W / 2, H = L.H, P = [[0, x, y, r], [.20, x, y + 3, r * 1.06], [.92, cx + w * .30, H * .36, T.r * .40], [1.36, cx + w * .74, H * .56, T.r * .62], [1.80, cx + w * .10, H * .74, T.r * 1.22], [2.18, cx - w * .70, H * .55, T.r * 1.02], [2.56, cx - w * .44, H * .20, T.r * .62], [2.86, T.x + w * .10, T.y - T.r * .62, T.r * .80], [LAND, T.x, T.y, T.r]], m = P.map((p, i) => { if (i < 2 || i === P.length - 1) return i < 2 ? [0, 0, 0] : [-w * .10, T.r * 1.5, T.r * .5]; const a = P[i - 1], b = P[i + 1]; return [1, 2, 3].map((j) => (b[j] - a[j]) / (b[0] - a[0])); });
    return (k) => { if (k >= LAND) return [T.x, T.y, T.r]; if (k <= 0) return [x, y, r]; let i = 0; while (k > P[i + 1][0]) i++; const a = P[i], b = P[i + 1], h = b[0] - a[0], u = (k - a[0]) / h, u2 = u * u, u3 = u2 * u; return [1, 2, 3].map((j) => (2 * u3 - 3 * u2 + 1) * a[j] + (u3 - 2 * u2 + u) * h * m[i][j - 1] + (3 * u2 - 2 * u3) * b[j] + (u3 - u2) * h * m[i + 1][j - 1]).map((v, j) => j === 2 ? Math.max(6, v) : v); };
  }
  function draw(dt, ms) {
    place(); const L = layout, C = HUE[mood], c = S.G.map((g, i) => spring(g, C[i], 34, 11.5, dt)); let x = spring(S.x, L.x, 70, 15, dt), y = spring(S.y, L.y, 70, 15, dt), r = spring(S.r, L.R, 78, 13.5, dt), n = spring(S.n, shape ? 2 : 5.2, 60, 13, dt), bg = 1, fill = 1, rg = 0, line = 1;
    S.hit = Math.max(0, S.hit - dt * 1.5); const open = clamp(S.in += dt / 1.1), o = 1 - Math.pow(1 - open, 3); r *= .72 + .28 * o; line = sm(.25, 1, open);
    if (S.shake > 0) { S.shake = Math.max(0, S.shake - dt * 2.2); x += Math.sin(S.shake * 26) * 13 * S.shake; }
    // idle: it breathes, leans and never quite settles
    r *= 1 + .011 * Math.sin(t * 1.25) + .006 * Math.sin(t * .71); n += .16 * Math.sin(t * .53) * (shape ? .5 : 1); if (!fly) { x += 1.8 * Math.sin(t * .47); y += 2.6 * Math.sin(t * .62 + 1); } const F = S.f; F[2] += ((F.on ? 1 : 0) - F[2]) * Math.min(1, dt * (F.on ? 9 : 2.6)); F.x += (F.tx - F.x) * Math.min(1, dt * 12); F.y += (F.ty - F.y) * Math.min(1, dt * 12);
    let str = [1, 0, 1], trail = 0, tail = null;
    if (fly) { const f = fly; f.s += dt * (f.fast ? 2.6 : 1); const k = f.s, T = f.to; f.from ||= [x, y, r];
      if (T) { f.path ||= route(f.from, T, L); const p = f.path(k), v = f.path(k + .012), dx = v[0] - p[0], dy = v[1] - p[1], sp = Math.hypot(dx, dy) / .012; [x, y, r] = p; n = 2; const st = 1 + Math.min(.42, sp / 3400) * sm(.35, .7, k) * (1 - sm(LAND - .1, LAND, k)), a = Math.atan2(dy, dx); str = [Math.cos(a), Math.sin(a), st];
        fill = 1 - sm(.50, 1.05, k); rg = sm(LAND - .16, LAND + .36, k); line = 1 - sm(LAND + .24, LAND + .56, k); trail = sm(.45, .8, k) * (1 - sm(LAND + .05, LAND + .4, k)); tail = []; for (let i = 0; i < 9; i++) tail.push(f.path(Math.max(.2, Math.min(k, LAND + .02) - i * .052 + (k > LAND ? Math.min(0, 0) : 0))));
        const w = sm(.55, 1.3, k) * .8; for (let i = 0; i < 3; i++) c[i] += (SPEC(k * .3 + .5, i) - c[i]) * w; f.pod?.(x, y, r, a, st); if (k > LAND && !f.landed) { f.landed = true; f.land?.(); } }
      else { [x, y, r] = f.from; r *= 1 + .25 * sm(0, .8, k); line = 1 - sm(0, .5, k); fill = 1 - sm(.05, .6, k); }
      bg = 1 - (T ? sm(.34, 1.45, k) : sm(0, .7, k)); if (k > (T ? LAND + .6 : .75)) return shut();
    }
    const d = size(); if (gl && !gl.isContextLost()) { gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U.res, cv.width, cv.height); gl.uniform2f(U.at, x * d, y * d); gl.uniform1f(U.R, Math.max(4, r * d)); for (const [k, v] of Object.entries({ t, n: Math.max(1.9, n), px: d * 1.15, bg, fill, rg, line, hit: S.hit, day: document.documentElement.classList.contains('dk') || $('#os.night') ? 0 : 1, look: fly ? 1 - sm(1.0, 2.0, fly.s) : 1, trail })) gl.uniform1f(U[k], v); gl.uniform3f(U.G, ...c); gl.uniform3f(U.fin, (F.x - x) / r, (F.y - y) / r, fly ? 0 : F[2]); gl.uniform3f(U.str, ...str); gl.uniform4fv(U.tr, (tail || Array(9).fill([0, 0, 1])).flatMap((p) => [p[0] * d, p[1] * d, p[2] * d, 0])); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    $('.pin', root).style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px)`;
  }
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), ARROW = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10h12M11 5l5 5-5 5"/></svg>';
  function page(bar) { const m = document.documentElement, k = $('meta[name=theme-color]'); if (bar) { m.style.setProperty('--page', '#0b1428'); if (k) { k._was ??= k.content; k.content = '#0b1428'; } } else { m.style.removeProperty('--page'); if (k?._was !== undefined) { k.content = $('#os.night') ? '#060609' : '#f7f7f8'; delete k._was; } } }
  function open() {
    if (on) return true; touch = matchMedia('(pointer:coarse)').matches; root = document.createElement('div'); root.id = 'portal'; root.dataset.own = 1; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Front door');
    root.innerHTML = `<canvas aria-hidden="true"></canvas><div class="pin"><div class="pinIn"></div></div><div class="keys" aria-label="Number pad" hidden>${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, 'x'].map((k) => k === '' ? '<span></span>' : `<button type="button" data-key="${k}" aria-label="${k === 'x' ? 'Delete' : k}">${k === 'x' ? '<svg width="26" height="20" viewBox="0 0 26 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.500 2.500H22a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H8.500L2 10zM12.500 7l6 6M18.500 7l-6 6"/></svg>' : k}</button>`).join('')}</div><button type="button" class="alt" hidden></button>`;
    $('#os').append(root); cv = $('canvas', root); mood = 'base'; shape = big = 0; fly = null; q = 1; slow = 16; padOn = touch; place(); S = { x: s0(layout.x), y: s0(layout.y), r: s0(layout.R), n: s0(5.2), G: HUE.base.map(s0), hit: 0, shake: 0, in: 0, f: Object.assign([0, 0, 0], { x: layout.x, y: layout.y, tx: layout.x, ty: layout.y, on: false }) }; const ok = build(); root.classList.toggle('flat', !ok);
    root.addEventListener('pointerdown', (x) => { const b = x.target.closest('[data-key]'); if (b) { x.preventDefault(); key(b.dataset.key); b.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(.9)', offset: .25 }, { transform: 'scale(1)' }], { duration: 260 }); } });
    const feel = (x) => { const b = root.getBoundingClientRect(), F = S.f; F.tx = x.clientX - b.x; F.ty = x.clientY - b.y; if (!F.on && F[2] < .05) { F.x = F.tx; F.y = F.ty; } F.on = true; clearTimeout(F.off); if (x.pointerType === 'mouse') F.off = setTimeout(() => { F.on = false; }, 1400); };
    root.addEventListener('pointermove', feel); root.addEventListener('pointerdown', (x) => { feel(x); if (!x.target.closest('button,input')) { S.hit = Math.max(S.hit, .75); S.r.s += layout.R * .22; } }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) root.addEventListener(k, (x) => { if (x.pointerType !== 'mouse' || k === 'pointerleave') S.f.on = false; });
    root.addEventListener('click', (x) => { if (x.target.closest('[data-key]')) { if (!x.detail) key(x.target.closest('[data-key]').dataset.key); return; } if (x.target.closest('.alt')) return done({ alt: true }); if (x.target.closest('.goOn')) done({ ok: true }); }); root.addEventListener('submit', (x) => { x.preventDefault(); const f = $('input[type=password]', root); if (f.value) done({ value: f.value }); });
    addEventListener('keydown', keys, true); on = true; last = performance.now(); page(true); window.Light && (Light.busy = Infinity); window.Cast?.hush(true); raf = requestAnimationFrame(frame); return true;
  }
  const hurry = () => { if (fly && fly.s > .5) fly.fast = true; }; // a tap during the flight brings him in sooner
  function shut() { removeEventListener('pointerdown', hurry, true); on = false; cancelAnimationFrame(raf); removeEventListener('keydown', keys, true); root.remove(); gl?.getExtension('WEBGL_lose_context')?.loseContext(); gl = null; const f = fly; fly = null; f?.end?.(); }
  function keys(x) { if (!on || !pend || x.metaKey || x.ctrlKey || x.altKey) return; if (pend.kind === 'pin') { if (/^\d$/.test(x.key)) { x.preventDefault(); if (!x.repeat) key(x.key); } else if (x.key === 'Backspace') { x.preventDefault(); key('x'); } } else if (pend.kind === 'go' && x.key === 'Enter' && !x.target.closest?.('button')) { x.preventDefault(); done({ ok: true }); } x.stopPropagation(); }
  let code = '', dots = 0;
  function boxes() { root.querySelectorAll('.bx').forEach((b, i) => { const full = i < code.length; b.classList.toggle('on', full); b.classList.toggle('at', i === code.length); if (!full) b.textContent = ''; }); $('.boxes', root)?.setAttribute('aria-label', `${code.length} of 4 digits entered`); }
  function key(k) {
    if (pend?.kind !== 'pin' || pend.busy) return; if (k === 'x') { code = code.slice(0, -1); return boxes(); } if (code.length > 3) return; code += k; const b = root.querySelectorAll('.bx')[code.length - 1]; boxes(); b.textContent = k; b.animate?.([{ transform: 'scale(.82)' }, { transform: 'scale(1.1)', offset: .4 }, { transform: 'scale(1)' }], { duration: 300, easing: 'ease-out' }); setTimeout(() => { if (b.textContent) b.innerHTML = '<i></i>'; }, code.length > 3 ? 240 : 520); S.hit = .85; S.r.s += layout.R * .32;
    if (code.length === 4) { pend.busy = true; const v = code; setTimeout(() => done({ value: v }), 330); }
  }
  function done(v) { if (!pend) return; const p = pend; pend = null; p.ok(v); }
  // One step of the sequence. Resolves with what the person did.
  function ask({ kind = 'go', title, note = '', alt = '', round = true, wide = true, tone = 'base', keep = false }) {
    open(); mood = tone; shape = +round; big = +wide; code = ''; const box = $('.pinIn', root), old = keep && kind === 'go' ? `<div class="boxes" aria-hidden="true">${'<span class="bx on"><i></i></span>'.repeat(4)}</div>` : '', pane = document.createElement('div'); pane.className = 'pane' + (tone === 'ok' ? ' okd' : ''); [...box.children].forEach((x) => { x.classList.add('out'); setTimeout(() => x.remove(), 320); });
    pane.innerHTML = `<h1>${esc(title)}</h1>${kind === 'pin' ? '<div class="boxes" role="img"><span class="bx"></span><span class="bx"></span><span class="bx"></span><span class="bx"></span></div>' : old || ''}${kind === 'pass' ? '<form><input type="text" name="username" value="owner" autocomplete="username" hidden><input type="password" autocomplete="current-password" aria-label="Passcode" placeholder="Passcode"><button class="goOn2" aria-label="Continue">' + ARROW + '</button></form>' : ''}${kind === 'go' ? `<button type="button" class="goOn" aria-label="Continue">${ARROW}</button>` : ''}<p class="note" role="status">${esc(note)}</p>`;
    box.append(pane); const K = $('.keys', root), pad = padOn = kind === 'pin' && touch; K.hidden = false; K.classList.toggle('on', pad); K.inert = !pad; const a = $('.alt', root); a.hidden = !alt; a.textContent = alt; a.classList.toggle('mid', !pad); if (kind === 'pin') boxes(); if (kind === 'pass' && !touch) $('input[type=password]', pane).focus(); if (kind === 'go') { S.hit = 1; if (!touch) $('.goOn', pane).focus({ preventScroll: true }); }
    return new Promise((ok) => { pend = { kind, ok }; });
  }
  const bad = async (note) => { mood = 'bad'; S.shake = 1; const n = root.querySelector('.pane:not(.out) .note'); if (n) n.textContent = note || ''; root.querySelectorAll('.pane:not(.out) .bx').forEach((b) => b.classList.add('no')); await new Promise((r) => setTimeout(r, 760)); mood = 'base'; };
  // Leaves for good. With a character it flies back and becomes him, otherwise it simply lifts away.
  async function leave(hero, onLand) {
    if (!on) return onLand?.(); const calm = window.Cast?.env.calm; let pod = null; root.classList.add('leaving'); pend = null; S.f.on = false; addEventListener('pointerdown', hurry, true); if (hero && !calm && gl) pod = await Cast.pod(hero); page(false); window.Light && (Light.busy = 0); window.Cast?.hush(false);
    return new Promise((ok) => { const base = root.getBoundingClientRect(); fly = { s: 0, end: () => { ok(!!pod); if (!pod) onLand?.(); } }; if (pod) { const b = pod.at(); Object.assign(fly, { to: { x: b.x - base.x, y: b.y - base.y, r: b.r }, pod: (x, y, r, a, st) => pod.move(x + base.x, y + base.y, r, a, st), land: () => { pod.wake(); onLand?.(); } }); } });
  }
  window.Portal = { open, ask, bad, leave, get on() { return on; }, _test: { get S() { return S; }, step: (dt) => draw(dt, 0), peek: () => { draw(0, 0); return cv.toDataURL('image/png'); }, hold() { cancelAnimationFrame(raf); raf = 0; }, fly: () => fly } };
})();

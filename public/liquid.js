/* Liquid: the plan tanks. A small water simulation per tank (it sloshes, splashes and settles) drawn at the screen's full resolution, with the level set to the exact share left. */
window.Liquid = (() => {
  const TICK = 1 / 240, sm = new Float32Array(48), N = 48, DROPS = 18, A = 46, INK = { claude: [1, .52, .2], chatgpt: [.06, .76, .67], grok: [.98, .70, .16], moon: [.46, .43, 1] };
  const FS = `precision highp float;uniform vec2 res;uniform float dpr,t,day;uniform vec4 box[3];uniform vec3 col[3];uniform float lv[3];uniform vec4 dr[${DROPS}];uniform sampler2D h;
float hs(float n){return fract(sin(n*91.345)*47453.5);}
float rr(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float at(float i,float r){vec4 c=texture2D(h,vec2((i+.5)/${N}.,(r+.5)/4.));return (c.r*255.*256.+c.g*255.)/65535.*2.-1.;}
float wv(float u,float r){float x=clamp(u,0.,1.)*${N - 1}.,i=floor(x),f=x-i;f=f*f*(3.-2.*f);return mix(at(i,r),at(min(i+1.,${N - 1}.),r),f)*${A}.;}
void main(){
 vec2 p=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/dpr;vec4 o=vec4(0.);
 for(int k=0;k<3;k++){vec4 b=box[k];vec2 c=b.xy,hf=b.zw;if(hf.x<1.||abs(p.x-c.x)>hf.x+14.)continue;float d=rr(p-c,hf,min(30.,hf.x*.55)),fk=float(k),in_=smoothstep(.7,-.7,d);if(in_<=0.)continue;
  float u=(p.x-c.x+hf.x)/(hf.x*2.),side=abs(u*2.-1.),bend=1.-side*side,bot_=c.y+hf.y,H=hf.y*2.;
  float a0=.9*sin(u*7.+t*1.25+fk*2.)+.6*sin(u*13.-t*1.8+fk),a1=.9*sin(u*6.-t*1.1+fk*3.+2.)+.5*sin(u*11.+t*1.5);
  float calm=smoothstep(0.,.03,lv[k])*(1.-smoothstep(.985,1.,lv[k])),s=bot_-H*lv[k]-(wv(u,fk)+a0)*calm,sb=bot_-H*lv[k]-(wv(1.-u,fk)*.45+a1)*calm-7.*sqrt(max(bend,0.))*calm;
  vec3 C=col[k];float low=1.-smoothstep(.06,.2,lv[k]);C=mix(C,vec3(1.,.27,.2),low*(.55+.2*sin(t*2.4)));vec3 deep=C*C*mix(.62,.9,day)+C*.1,lite=mix(C,vec3(1.),.34);
  // the empty glass
  vec4 g=vec4(mix(vec3(1.),vec3(.7,.76,1.),1.-day)*.0,0.);float edge=smoothstep(-9.,0.,d);g=mix(vec4(vec3(1.)*(.10+.16*day),.10+.16*day),vec4(vec3(1.)*(.30+.35*day),.30+.35*day),edge);
  float y=p.y-s,yb=p.y-sb;vec4 q=g;
  if(yb>0.&&lv[k]>.002){ // the far side of the surface, seen from slightly above
   float f=smoothstep(0.,1.2,yb);vec3 top=mix(lite,vec3(1.),.22+.2*sin(u*9.+t*1.3+p.y*.3));q=mix(q,vec4(top,1.)*.86,f);}
  if(y>-1.&&lv[k]>.002){
   float dp=clamp(y/max(H*lv[k],1.),0.,1.);vec2 w=vec2(u*2.2,y*.018);w+=.22*sin(w.yx*3.1+vec2(t*.5,-t*.42)+fk);w+=.12*sin(w.yx*6.3+vec2(-t*.7,t*.6));
   float sw=.5+.5*sin(w.x*4.2+w.y*3.+sin(w.y*5.-t*.35)*1.3);vec3 L=mix(mix(C,lite,.35),deep,smoothstep(0.,1.,dp*.95));L+=lite*.16*(sw-.5)*(1.-dp*.4);
   float ca=pow(.5+.5*sin(w.x*11.+sin(y*.09+t)*1.6),8.)*exp(-y*.026);L+=vec3(1.)*ca*.17; // light dancing just under the surface
   L*=1.-.34*smoothstep(-15.,0.,d);L+=lite*.5*smoothstep(-5.,-1.2,d)*smoothstep(.25,.95,u)*.6; // glass bends the light at the walls
   L+=lite*.35*exp(-pow((bot_-p.y)/26.,2.))*bend; // glow gathering at the bottom
   for(int j=0;j<6;j++){float jj=float(j)+fk*7.,sp=.05+.07*hs(jj),life=fract(t*sp+hs(jj+3.)),by=bot_-6.-life*H*lv[k],bx=c.x+(hs(jj+floor(t*sp+hs(jj+3.))*3.1)-.5)*hf.x*1.45+sin(t*1.7+jj)*3.,rd=1.3+2.6*hs(jj+9.)*(.6+life);float bd=length(p-vec2(bx,by));float al=smoothstep(0.,.12,life)*(1.-smoothstep(.9,1.,life));L+=vec3(1.)*al*(.34*smoothstep(1.1,0.,abs(bd-rd))+.7*smoothstep(1.2,0.,length(p-vec2(bx-rd*.35,by-rd*.4))-rd*.16));}
   q=mix(q,vec4(clamp(L,0.,1.),1.)*.97,smoothstep(-.6,.6,y));
   q.rgb+=vec3(1.)*(.72*exp(-pow((y-.8)/1.15,2.))+.14*exp(-max(y,0.)/6.))*(1.-.45*side);}
  // the glass in front: a long soft reflection, a thin one, and a bright lip
  float sl=smoothstep(5.,0.,abs(p.x-(c.x-hf.x*.66)))*smoothstep(.02,.2,(p.y-c.y+hf.y)/H)*smoothstep(.98,.55,(p.y-c.y+hf.y)/H);q.rgb+=vec3(1.)*(.26*sl+.12*smoothstep(1.6,0.,abs(p.x-(c.x+hf.x*.78))))*(1.-.4*day*step(y,0.));q.a=max(q.a,.26*sl);
  float lip=smoothstep(1.5,.2,abs(d+1.));float lit=.35+.65*smoothstep(1.,-.6,(p.y-c.y)/hf.y);q=mix(q,vec4(vec3(1.),1.)*mix(.55,.95,day),lip*lit*mix(.6,.9,day));
  o=mix(o,q,in_);}
 for(int j=0;j<${DROPS};j++){vec4 b=dr[j];if(b.z<.1)continue;float d=length(p-b.xy)-b.z,f=smoothstep(.6,-.6,d);if(f<=0.)continue;vec3 C=b.w<.5?col[0]:b.w<1.5?col[1]:col[2];vec3 L=mix(C*.8,mix(C,vec3(1.),.4),smoothstep(b.z,-b.z,p.y-b.y));L+=.8*smoothstep(1.,0.,length(p-b.xy+b.z*vec2(.35,.4))-b.z*.2);o=mix(o,vec4(L,1.),f);}
 gl_FragColor=o;}`;
  let cv = null, gl = null, P, U, tex, raf = 0, last = 0, t = 0, W = 0, H = 0, jars = [], drops = [], pix = new Uint8Array(N * 4 * 4), held = null, owed = 0;
  function build() {
    gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false }); if (!gl) return false; P = gl.createProgram();
    for (const [k, s] of [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [gl.FRAGMENT_SHADER, FS]]) { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.warn('liquid', gl.getShaderInfoLog(x)); gl.attachShader(P, x); }
    gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) { gl = null; return false; } gl.useProgram(P); U = {}; for (const k of ['res', 'dpr', 't', 'day', 'box', 'col', 'lv', 'dr', 'h']) U[k] = gl.getUniformLocation(P, k);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(P, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return true;
  }
  const measure = () => { const b = cv.getBoundingClientRect(), k = cv.offsetWidth ? b.width / cv.offsetWidth : 1; W = cv.offsetWidth; H = cv.offsetHeight; for (const j of jars) { const r = j.el.getBoundingClientRect(); j.w = r.width / k; j.hh = r.height / k; j.x = (r.x - b.x) / k + j.w / 2; j.y = (r.y - b.y) / k + j.hh / 2; } };
  // Pushes the surface down at one spot. The water it moves comes up everywhere else, so the amount never changes.
  function push(j, u, f, wide = .1) { let s = 0; for (let i = 0; i < N; i++) { const d = (i / (N - 1) - u) / wide, x = Math.exp(-d * d) * f; j.v[i] -= x; s += x; } s /= N; for (let i = 0; i < N; i++) j.v[i] += s; }
  function splash(j, u, f = 1) { if (j.now < .02) return; push(j, u, 330 * f); const y0 = j.y + j.hh / 2 - j.hh * j.now; for (let i = 0; i < 7; i++) { const d = drops[j.nx = ((j.nx || 0) + 1) % 6 + j.i * 6] ||= {}; Object.assign(d, { x: j.x - j.w / 2 + u * j.w + (Math.random() - .5) * 14, y: y0 - 3, vx: (Math.random() - .5) * 130, vy: -(110 + Math.random() * 190) * f, r: 1.6 + Math.random() * 3, j, on: true }); } }
  function step(dt) {
    for (const j of jars) {
      const g = j.goal ?? 0; j.vl += ((g - j.now) * 26 - j.vl * 8.6) * dt; const was = j.now; j.now = Math.max(0, Math.min(1, j.now + j.vl * dt)); if (Math.abs(g - j.now) < .0004 && Math.abs(j.vl) < .002) { j.now = g; j.vl = 0; } if (Math.abs(j.now - was) > .0004) push(j, .5 + .42 * Math.sin(t * 5 + j.i * 2), (j.now - was) * -900, .22);
      const h = j.h, v = j.v; { const k = dt; for (let i = 0; i < N; i++) { const l = h[i ? i - 1 : 0], r = h[i < N - 1 ? i + 1 : i]; v[i] += ((l + r - 2 * h[i]) * 4600 - h[i] * 24 - v[i] * 1.25) * k; } for (let i = 1; i < N - 1; i++) sm[i] = v[i] + (v[i - 1] + v[i + 1] - 2 * v[i]) * .045; for (let i = 1; i < N - 1; i++) v[i] = sm[i]; let m = 0; for (let i = 0; i < N; i++) { h[i] += v[i] * k; m += h[i]; } m /= N; for (let i = 0; i < N; i++) h[i] = Math.max(-A, Math.min(A, h[i] - m)); }
    }
    for (const d of drops) if (d?.on) { d.vy += 720 * dt; d.x += d.vx * dt; d.y += d.vy * dt; const j = d.j, l = j.x - j.w / 2 + 5, r = j.x + j.w / 2 - 5; if (d.y > j.y - j.hh / 2 && (d.x < l || d.x > r)) { d.x = Math.max(l, Math.min(r, d.x)); d.vx *= -.4; } if (d.vy > 0 && d.y > j.y + j.hh / 2 - j.hh * j.now) { d.on = false; push(j, (d.x - j.x) / j.w + .5, 34 * d.r / 3, .05); } }
  }
  function frame(ms) {
    if (!cv?.isConnected) { raf = 0; cv = gl = null; jars = []; drops = []; return; } raf = requestAnimationFrame(frame); if (document.hidden || !gl || gl.isContextLost()) return; const dt = Math.min(.033, (ms - last) / 1000 || .016); last = ms; t += dt * (window.Light?.calm ? .3 : 1); measure(); if (W < 2) return; owed = Math.min(.05, owed + dt); while (owed >= TICK) { step(TICK); owed -= TICK; }
    const dpr = Math.min(3, devicePixelRatio || 1), w = Math.round(W * dpr), h = Math.round(H * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } gl.viewport(0, 0, w, h);
    const box = new Float32Array(12), col = new Float32Array(9), lv = new Float32Array(3), dr = new Float32Array(DROPS * 4);
    jars.forEach((j, i) => { box.set([j.x, j.y, j.w / 2, j.hh / 2], i * 4); col.set(INK[j.id], i * 3); lv[i] = j.now; for (let x = 0; x < N; x++) { const q = Math.round((j.h[x] / A * .5 + .5) * 65535), o = (i * N + x) * 4; pix[o] = q >> 8; pix[o + 1] = q & 255; pix[o + 3] = 255; } }); drops.forEach((d, i) => { if (d?.on && i < DROPS) dr.set([d.x, d.y, d.r, d.j.i], i * 4); });
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, 4, 0, gl.RGBA, gl.UNSIGNED_BYTE, pix); gl.uniform2f(U.res, w, h); gl.uniform1f(U.dpr, dpr); gl.uniform1f(U.t, t); gl.uniform1f(U.day, window.Cast?.env.day ? 1 : 0); gl.uniform4fv(U.box, box); gl.uniform3fv(U.col, col); gl.uniform1fv(U.lv, lv); gl.uniform4fv(U.dr, dr); gl.uniform1i(U.h, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
    // each character rides on its own water, leaning with the slope
    for (const j of jars) { if (j.ride) { const m = N >> 1, y = j.hh * j.now + j.h[m] * .9, s = (j.h[m + 7] - j.h[m - 7]) * .55; j.lean = (j.lean || 0) + (s - (j.lean || 0)) * .16; j.ride.style.transform = `translateY(${(-y).toFixed(2)}px) rotate(${Math.max(-16, Math.min(16, -j.lean)).toFixed(2)}deg)`; } if (j.pc && j.goal != null) { const x = Math.round(j.now * 100) + '%'; if (j.pc.textContent !== x) j.pc.textContent = x; } }
  }
  const spot = (x, j) => { const r = j.el.getBoundingClientRect(); return Math.max(.04, Math.min(.96, (x.clientX - r.x) / r.width)); };
  return {
    // Called after every redraw of the sheet. Keeps the water that is already moving.
    mount(root) { const c = root?.querySelector('canvas.liq'); if (!c) return; if (c !== cv) { cv = c; jars = []; drops = []; if (!build()) { cv = null; return root.classList.add('plainsea'); } last = performance.now(); if (!raf) raf = requestAnimationFrame(frame); c.addEventListener('webglcontextlost', (e) => e.preventDefault()); c.addEventListener('webglcontextrestored', build); }
      root.querySelectorAll('[data-jar]').forEach((el, i) => { let j = jars[i]; if (!j) { j = jars[i] = { i, id: el.dataset.jar, now: 0, vl: 0, h: new Float32Array(N), v: new Float32Array(N) }; el.addEventListener('pointerdown', (x) => { splash(j, spot(x, j), 1); held = { j, u: spot(x, j) }; }); el.addEventListener('pointermove', (x) => { if (held?.j !== j || !x.buttons) return; const u = spot(x, j), d = u - held.u; held.u = u; push(j, u, Math.min(150, Math.abs(d) * 1500), .12); }); } j.el = el; j.ride = el.querySelector('x-ride'); j.pc = root.querySelector(`[data-pc="${j.id}"]`); j.goal = el.dataset.left === '' ? null : +el.dataset.left; }); },
    splash: (id, f) => { const j = jars.find((x) => x.id === id); if (j) splash(j, .5, f); }, jars: () => jars
  };
})();

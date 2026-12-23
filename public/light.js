/* The living background: pools of color that flow through each other behind whoever is on stage, breathe, and send out slow waves.
   One small shader paints it at a fraction of the screen's size and the phone smooths it up, so it costs almost nothing. At night the light line runs through it. */
(() => {
  // Neighboring colors only, so they melt into each other instead of turning grey. Each set slowly trades places with itself.
  const SETS = { o: [[.60, .70, 1], [.80, .68, 1], [1, .72, .86], [.62, .86, 1]], claude: [[1, .66, .40], [1, .56, .52], [1, .82, .48], [1, .70, .72]], chatgpt: [[.38, .88, .80], [.50, .82, 1], [.62, .94, .78], [.44, .90, .96]], grok: [[.62, .60, 1], [.82, .62, 1], [.54, .74, 1], [.96, .66, .94]] };
  const V = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const HEAD = `precision highp float;uniform vec2 res;uniform vec2 at;uniform float t,lv,size,s,y,a_;uniform vec3 c[4];uniform vec4 tap;uniform vec3 mono;
float n1(vec2 p){return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5);}
float wave(float r,float k,float w){float d=(r-k*1.75)/w;return exp(-d*d)*smoothstep(0.,.12,k)*(1.-k)*(1.-k);}
vec4 pool(vec2 uv){
 float m=min(res.x,res.y);vec2 p=(uv-at)*res/m/size,q=p;
 p+=.17*sin(p.yx*vec2(2.7,2.3)+vec2(t*.43,-t*.37));p+=.10*sin(p.yx*vec2(5.1,4.3)+vec2(-t*.61,t*.53)+1.7);
 float br=.5+.5*sin(t*1.3+.4*sin(t*.31)),r=length(q);vec3 o=vec3(0.);float w=0.;
 vec2 e0=vec2(.34*sin(t*.41),.24*cos(t*.33)),e1=vec2(-.36*cos(t*.29+1.),.30*sin(t*.47)),e2=vec2(.30*cos(t*.37+2.),-.34*sin(t*.31+1.)),e3=vec2(-.28*sin(t*.35+3.),-.26*cos(t*.43));
 float w0=exp(-dot(p-e0,p-e0)*5.2),w1=exp(-dot(p-e1,p-e1)*5.8),w2=exp(-dot(p-e2,p-e2)*5.6),w3=exp(-dot(p-e3,p-e3)*6.4);
 float wc=(.55+.65*br)*exp(-r*r*(8.5-3.*br));w=w0+w1+w2+w3+wc;vec4 k=vec4(w0+wc*.5,w1+wc*.4,w2,w3)+.002;k*=k;o=(c[0]*k.x+c[1]*k.y+c[2]*k.z+c[3]*k.w)/(k.x+k.y+k.z+k.w);
 float a=(1.-exp(-w*1.9))*exp(-r*r*(1.75-.65*br-.6*lv))*(.74+.26*br);
 a+=.42*wave(r,fract(t*.14),.15)+.42*wave(r,fract(t*.14+.5),.15);
 vec2 z=(uv-tap.xy)*res/m;a+=.6*wave(length(z),tap.z,.11);a*=smoothstep(0.,.13,uv.y);
 return vec4(o,clamp(a,0.,1.));}`;
  const DAY = HEAD + `void main(){vec2 uv=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/res;vec4 k=pool(uv);vec3 o=mix(vec3(.972,.972,.978),k.rgb,k.a*.9*s);o+=(n1(gl_FragCoord.xy)-.5)/255.;gl_FragColor=vec4(o,1.);}`;
  const NIGHT = HEAD + `void main(){vec2 uv=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/res;float ux=uv.x,x=(ux-.5)*min(1.,res.x/res.y*1.9)+.5,py=uv.y;float env=.35+.65*sin(3.1416*ux),k=a_*(1.+lv*.9);
 float w1=y+k*env*(.12*sin(x*4.6+t*.7)+.05*sin(x*9.-t*1.1)+lv*.05*sin(x*23.+t*5.)),w2=y+.05+k*(.1*sin(x*3.1-t*.45+1.7)+.05*sin(x*7.+t*.6));
 vec3 p1=vec3(.2,.26,1.),p2=vec3(.93,.28,.86),p3=vec3(.08,.86,.7),p4=vec3(1.,.5,.2);float h=x*2.2+.5*sin(t*.21)+t*.05;
 vec3 pal=mix(mix(p1,p2,.5+.5*sin(h*1.9)),mix(p3,p4,.5+.5*sin(h*1.3+2.)),.5+.5*sin(h*1.1+4.)),q=mix(pal,mono,.62*smoothstep(0.,.6,mono.r+mono.g+mono.b));
 float d1=py-w1,d2=py-w2,g1=exp(-abs(d1)/(d1>0.?.085+.04*sin(x*5.+t*.4):.04)),g2=exp(-abs(d2)/(.12+.04*sin(x*4.-t*.3))),li=exp(-d1*d1*50000.);
 vec4 b=pool(uv);float bl=dot(b.rgb,vec3(.3,.5,.2));vec3 deep=max(mix(vec3(bl),b.rgb,2.5),0.);deep=deep*deep*.62;vec3 o=vec3(.040,.041,.058)+deep*b.a*.50*s+(q*g1*.30+mix(q.brg,q,.45)*g2*.10)*s+mix(q,vec3(1.),.65)*li*s*.5;o+=(n1(gl_FragCoord.xy)-.5)/160.;gl_FragColor=vec4(o,1.);}`;
  const now = { y: .25, a: .5, s: 0, lv: 0, size: 1, c: [0, 0, 0], at: null, cols: SETS.o.map((x) => [...x]), rate: 1, day: 1 }, to = { ...now, s: 1, who: 'o', day: 1 };
  let cv, gl, P = {}, last = 0, seen = 0, slow = 16, t = Math.random() * 500, n = 0, W = 1, H = 1, tap = [0, 0, 1]; const names = ['res', 'at', 't', 'lv', 'size', 's', 'y', 'a_', 'c', 'tap', 'mono'];
  function program(src) {
    const p = gl.createProgram(); for (const [k, x] of [[gl.VERTEX_SHADER, V], [gl.FRAGMENT_SHADER, src]]) { const h = gl.createShader(k); gl.shaderSource(h, x); gl.compileShader(h); gl.attachShader(p, h); }
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('background', gl.getProgramInfoLog(p)); return null; } const U = {}; for (const k of names) U[k] = gl.getUniformLocation(p, k); return { p, U };
  }
  function build() { P = {}; gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false }); if (!gl) return; gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); }
  // windows in motion come first: the color waits a beat while one opens
  function tick(ms) {
    requestAnimationFrame(tick); if (!gl || document.hidden || gl.isContextLost()) return; n++; slow += (Math.min(60, ms - seen) - slow) * .08; seen = ms; if (ms < (window.Light.busy || 0) || (slow > 21 && n % 2)) return; if (W < 2 || n % 40 === 0) { W = cv.clientWidth; H = cv.clientHeight; } if (W < 2) return;
    const dt = Math.min(.06, (ms - last) / 1000 || .016), e = (r) => 1 - Math.exp(-dt * r), k = e(3.6); last = ms; now.rate += ((to.rate || 1) - now.rate) * e(2); t += dt * (window.Light.calm ? .12 : now.rate * 1.35); tap[2] = Math.min(1, tap[2] + dt / 1.5);
    for (const q of ['y', 'a', 's', 'size']) now[q] += (to[q] - now[q]) * k; now.lv += ((to.lv || 0) - now.lv) * Math.min(1, dt * 14); const at = to.at || [W / 2, H * .25]; now.at ||= [...at]; for (let i = 0; i < 2; i++) now.at[i] += (at[i] - now.at[i]) * k;
    const set = SETS[to.who] || SETS.o, turn = Math.floor(t / 7), quick = now.who !== to.who ? (now.who = to.who, now.fast = 1.2) : now.fast = Math.max(0, (now.fast || 0) - dt); for (let i = 0; i < 4; i++) { const x = set[(i + turn) % 4]; for (let j = 0; j < 3; j++) now.cols[i][j] += (x[j] - now.cols[i][j]) * e(quick > 0 ? 4.2 : .55); } for (let i = 0; i < 3; i++) now.c[i] += (to.c[i] - now.c[i]) * k;
    const key = to.day ? 'day' : 'night', r = P[key] ||= program(to.day ? DAY : NIGHT); if (!r) return; const tall = to.day ? 200 : 520, h = tall, w = Math.max(1, Math.round(W / H * tall)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const U = r.U; gl.useProgram(r.p); gl.viewport(0, 0, w, h); gl.uniform2f(U.res, w, h); gl.uniform2f(U.at, now.at[0] / W, now.at[1] / H); gl.uniform1f(U.t, t); gl.uniform1f(U.lv, now.lv); gl.uniform1f(U.size, now.size); gl.uniform1f(U.s, now.s); gl.uniform1f(U.y, now.y); gl.uniform1f(U.a_, now.a); gl.uniform3fv(U.c, now.cols.flat()); gl.uniform4f(U.tap, tap[0] / W, tap[1] / H, tap[2], 0); gl.uniform3f(U.mono, ...now.c); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  window.Light = { busy: 0, calm: false, bloom() { now.s = 0; now.size = .25; }, ripple(x, y) { tap = [x ?? now.at?.[0] ?? 0, y ?? now.at?.[1] ?? 0, 0]; }, set(p) { Object.assign(to, p); }, start(c) { cv = c; cv.addEventListener('webglcontextlost', (e) => e.preventDefault()); cv.addEventListener('webglcontextrestored', build); build(); requestAnimationFrame(tick); } };
})();

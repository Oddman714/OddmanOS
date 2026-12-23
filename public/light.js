/* One continuous light behind every screen. It drifts, shimmers, and takes the color of whoever is active. */
(() => {
  // The waves and colors only change left to right, so they are worked out on a strip of 129 columns and the pixels just blend between them.
  const N = 128, V = `precision highp float;attribute vec2 a;uniform vec2 res;uniform float t,y,a_,day,lv;uniform vec3 c;varying float w1,w2,k1,k2,py;varying vec3 q;
void main(){gl_Position=vec4(a,0.,1.);py=.5-a.y*.5;float ux=a.x*.5+.5,x=(ux-.5)*min(1.,res.x/res.y*1.9)+.5;float env=.35+.65*sin(3.1416*ux),k=a_*(1.+lv*.9);
 w1=y+k*env*(.12*sin(x*4.6+t*.7)+.05*sin(x*9.-t*1.1)+lv*.05*sin(x*23.+t*5.));w2=y+.05+k*(.1*sin(x*3.1-t*.45+1.7)+.05*sin(x*7.+t*.6));
 k1=.085+.04*sin(x*5.+t*.4);k2=.12+.04*sin(x*4.-t*.3);
 vec3 p1=vec3(.2,.26,1.),p2=vec3(.93,.28,.86),p3=vec3(.08,.86,.7),p4=vec3(1.,.5,.2);float h=x*2.2+.5*sin(t*.21)+t*.05;
 vec3 pal=mix(mix(p1,p2,.5+.5*sin(h*1.9)),mix(p3,p4,.5+.5*sin(h*1.3+2.)),.5+.5*sin(h*1.1+4.));q=mix(pal,c,.62*smoothstep(0.,.6,c.r+c.g+c.b));}`;
  const F = `precision highp float;uniform float s,day;varying float w1,w2,k1,k2,py;varying vec3 q;
void main(){float d1=py-w1,d2=py-w2,g1=exp(-abs(d1)/(d1>0.?k1:.04)),g2=exp(-abs(d2)/k2),li=exp(-d1*d1*50000.);vec3 o;
 if(day<.99){vec3 glow=q*g1*.75+mix(q.brg,q,.45)*g2*.3;o=vec3(.036,.036,.05)+glow*s+mix(q,vec3(1.),.65)*li*s*.8;}
 if(day>.01){vec3 dy=mix(vec3(.985,.988,.995),vec3(.87,.88,.905),py);dy=mix(dy,mix(q,vec3(1.),.35),clamp((g1*.5+g2*.22)*s,0.,.6));dy=mix(dy,vec3(1.),li*s*.8);o=mix(o,dy,day);}
 o+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.2)))*43758.5)-.5)/160.;gl_FragColor=vec4(o,1.);}`;
  const now = { y: .3, a: .3, s: .6, day: 0, lv: 0, c: [0, 0, 0] }, want = { y: .3, a: .3, s: .6, day: 0, lv: 0, c: [0, 0, 0] };
  let gl, U, cv, last = 0, t = Math.random() * 60, n = 0, first = true, W = 1, H = 1;
  const setup = () => { const p = gl.createProgram(); [[gl.VERTEX_SHADER, V], [gl.FRAGMENT_SHADER, F]].forEach(([k, s]) => { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); gl.useProgram(p); U = {}; for (const k of ['res', 't', 'y', 'a_', 's', 'day', 'lv', 'c']) U[k] = gl.getUniformLocation(p, k); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(Array.from({ length: N + 1 }, (_, i) => [i / N * 2 - 1, -1, i / N * 2 - 1, 1]).flat()), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); };
  const draw = (ms) => {
    requestAnimationFrame(draw); n++; if (document.hidden || (ms < (window.Light.busy || 0) && n % 3)) return; const dt = Math.min(.1, (ms - last) / 1000 || .016); last = ms; const calm = window.Cast?.env.calm; if (!calm) t += dt; else if (n % 20 && !first) return;
    const k = first || calm ? 1 : 1 - Math.exp(-dt * 4.6); first = false; for (const q of ['y', 'a', 's', 'day']) now[q] += (want[q] - now[q]) * k; now.lv += (want.lv - now.lv) * (1 - Math.exp(-dt * 14)); now.c = now.c.map((v, i) => v + (want.c[i] - v) * k);
    if (window.Cast) window.Cast.env.light = want.c[0] + want.c[1] + want.c[2] > .01 ? now.c : [.45 + .3 * Math.sin(t * .2), .3 + .2 * Math.sin(t * .27 + 2), .8];
    if (gl.isContextLost()) return; if (W < 2 || n % 30 === 0) { W = cv.clientWidth; H = cv.clientHeight; } const r = Math.min(1, 520 / Math.max(1, H)), w = Math.max(1, Math.round(W * r)), h = Math.max(1, Math.round(H * r)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
    gl.uniform2f(U.res, w, h); gl.uniform1f(U.t, t); for (const q of ['y', 'a', 's', 'day', 'lv']) gl.uniform1f(U[q === 'a' ? 'a_' : q], now[q]); gl.uniform3f(U.c, ...now.c); gl.drawArrays(gl.TRIANGLE_STRIP, 0, N * 2 + 2);
  };
  window.Light = { set: (o) => Object.assign(want, o), start(c) { cv = c; gl = c.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false }); if (!gl) return; c.addEventListener('webglcontextlost', (e) => e.preventDefault()); c.addEventListener('webglcontextrestored', setup); setup(); requestAnimationFrame(draw); } };
})();

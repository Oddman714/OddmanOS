/* One continuous light behind every screen. It drifts, shimmers, and takes the color of whoever is active. */
(() => {
  const F = `precision highp float;uniform vec2 res;uniform float t,y,a,s,day,lv;uniform vec3 c;
void main(){vec2 u=gl_FragCoord.xy/res;u.y=1.-u.y;float x=(u.x-.5)*min(1.,res.x/res.y*1.9)+.5;float env=.35+.65*sin(3.1416*clamp(u.x,0.,1.)),k=a*(1.+lv*.9);
 float w1=y+k*env*(.12*sin(x*4.6+t*.7)+.05*sin(x*9.-t*1.1)+lv*.05*sin(x*23.+t*5.)),w2=y+.05+k*(.1*sin(x*3.1-t*.45+1.7)+.05*sin(x*7.+t*.6));
 float d1=u.y-w1,d2=u.y-w2,g1=exp(-abs(d1)/(d1>0.?.085+.04*sin(x*5.+t*.4):.04)),g2=exp(-abs(d2)/(.12+.04*sin(x*4.-t*.3))),li=exp(-d1*d1*res.y*res.y*.16);
 vec3 p1=vec3(.2,.26,1.),p2=vec3(.93,.28,.86),p3=vec3(.08,.86,.7),p4=vec3(1.,.5,.2);float h=x*2.2+.5*sin(t*.21)+t*.05;
 vec3 pal=mix(mix(p1,p2,.5+.5*sin(h*1.9)),mix(p3,p4,.5+.5*sin(h*1.3+2.)),.5+.5*sin(h*1.1+4.));float hs=step(.01,c.r+c.g+c.b);vec3 q=mix(pal,mix(pal,c,.62),hs);
 vec3 glow=q*g1*.75+mix(q.brg,q,.45)*g2*.3,nt=vec3(.036,.036,.05)+glow*s+mix(q,vec3(1.),.65)*li*s*.8;
 vec3 dy=mix(vec3(.985,.988,.995),vec3(.87,.88,.905),u.y);dy=mix(dy,mix(q,vec3(1.),.35),clamp((g1*.5+g2*.22)*s,0.,.6));dy=mix(dy,vec3(1.),li*s*.8);
 vec3 o=mix(nt,dy,day);o+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.2)))*43758.5)-.5)/160.;gl_FragColor=vec4(o,1.);}`;
  const now = { y: .3, a: .3, s: .6, day: 0, lv: 0, c: [0, 0, 0] }, want = { y: .3, a: .3, s: .6, day: 0, lv: 0, c: [0, 0, 0] };
  let gl, U, cv, last = 0, t = Math.random() * 60, n = 0, first = true;
  const setup = () => { const p = gl.createProgram(); [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [gl.FRAGMENT_SHADER, F]].forEach(([k, s]) => { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); gl.useProgram(p); U = {}; for (const k of ['res', 't', 'y', 'a', 's', 'day', 'lv', 'c']) U[k] = gl.getUniformLocation(p, k); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); };
  const draw = (ms) => {
    requestAnimationFrame(draw); if (++n % 2 && !first) return; const dt = Math.min(.1, (ms - last) / 1000 || .016); last = ms; const calm = window.Cast?.env.calm; if (!calm) t += dt; else if (n % 20 && !first) return;
    const k = first || calm ? 1 : 1 - Math.exp(-dt * 3.4); first = false; for (const q of ['y', 'a', 's', 'day']) now[q] += (want[q] - now[q]) * k; now.lv += (want.lv - now.lv) * (1 - Math.exp(-dt * 14)); now.c = now.c.map((v, i) => v + (want.c[i] - v) * k);
    if (window.Cast) window.Cast.env.light = want.c[0] + want.c[1] + want.c[2] > .01 ? now.c : [.45 + .3 * Math.sin(t * .2), .3 + .2 * Math.sin(t * .27 + 2), .8];
    if (gl.isContextLost()) return; const r = Math.min(1, 560 / Math.max(1, cv.clientHeight)), w = Math.max(1, Math.round(cv.clientWidth * r)), h = Math.max(1, Math.round(cv.clientHeight * r)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
    gl.uniform2f(U.res, w, h); gl.uniform1f(U.t, t); for (const q of ['y', 'a', 's', 'day', 'lv']) gl.uniform1f(U[q], now[q]); gl.uniform3f(U.c, ...now.c); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  window.Light = { set: (o) => Object.assign(want, o), start(c) { cv = c; gl = c.getContext('webgl', { alpha: false, antialias: false }); if (!gl) return; c.addEventListener('webglcontextlost', (e) => e.preventDefault()); c.addEventListener('webglcontextrestored', setup); setup(); requestAnimationFrame(draw); } };
})();

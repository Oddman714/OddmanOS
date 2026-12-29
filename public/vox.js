/* Voice: hears you, knows when you have finished, and plays the bots' voices. Sound only ever goes to your own server. */
window.Vox = (() => {
  let ctx = null, mic = null, node = null, added = false, frame = null, playing = null;
  const can = () => !!(navigator.mediaDevices?.getUserMedia && window.AudioContext && window.AudioWorkletNode);
  // Both of these must start inside a tap, or the iPhone refuses.
  // The iPhone can pause sound for a call, another app or a locked screen and never bring it back, so a start that takes too long gets a fresh one.
  const soon = (p, ms) => Promise.race([Promise.resolve(p).catch(() => {}), new Promise((ok) => setTimeout(ok, ms))]);
  const fresh = () => { const old = ctx; ctx = new AudioContext(); added = false; node = null; if (old && old.state !== 'closed') old.close().catch(() => {}); };
  const wake = async () => { if (!ctx || ctx.state === 'closed') fresh(); if (ctx.state === 'running') return; await soon(ctx.resume(), 1200); if (ctx.state === 'running') return; fresh(); await soon(ctx.resume(), 1200); };
  async function open() {
    const k = mic?.getAudioTracks()[0]; if (k?.readyState === 'live' && !k.muted && node && ctx?.state === 'running') return; for (const t of mic?.getTracks() || []) t.stop(); mic = null;
    try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch { /* older iPhone */ }
    const w = wake(); mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); await w;
    if (!added) { await ctx.audioWorklet.addModule('mic.js'); added = true; }
    node?.disconnect(); node = new AudioWorkletNode(ctx, 'mic', { numberOfInputs: 1, numberOfOutputs: 1 }); node.port.onmessage = (e) => frame?.(e.data);
    const hush = ctx.createGain(); hush.gain.value = 0; ctx.createMediaStreamSource(mic).connect(node); node.connect(hush); hush.connect(ctx.destination);
  }
  function close() { frame = null; cut(); for (const t of mic?.getTracks() || []) t.stop(); mic = null; try { node?.disconnect(); } catch { /* gone */ } node = null; try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch { /* fine */ } }
  function pcm(parts, rate) { let n = 0; for (const p of parts) n += p.length; const x = new Float32Array(n); let at = 0; for (const p of parts) { x.set(p, at); at += p.length; } const k = rate / 16000, m = Math.floor(n / k), o = new Int16Array(m); for (let i = 0; i < m; i++) { const a = Math.floor(i * k), b = Math.max(a + 1, Math.floor((i + 1) * k)); let s = 0; for (let j = a; j < b; j++) s += x[j] || 0; o[i] = Math.max(-1, Math.min(1, s / (b - a))) * 32767; } return o.buffer; }
  // Listens for one thing said. Learns the room's own noise first, so a fan or a TV does not count as talking.
  function listen({ level = () => {}, began = () => {}, done, pre = null, quiet = 850, most = 45, pause = null }) {
    let floor = .006, on = !!pre, run = 0, still = 0, hinted = false, keep = pre ? [...pre] : [], over = false, seen = performance.now(); const ms = (n) => n / ctx.sampleRate * 1000;
    const dead = setInterval(() => { if (document.hidden) { seen = performance.now(); return; } if (performance.now() - seen > 3200) end(false, true); }, 800); // no sound at all arriving means the microphone was taken away
    const end = (send, deaf) => { if (over) return; over = true; clearInterval(dead); if (frame === f) frame = null; level(0); done(send && on ? pcm(keep, ctx.sampleRate) : null, deaf); };
    const f = (x) => { seen = performance.now();
      let s = 0; for (const v of x) s += v * v; const r = Math.sqrt(s / x.length), t = Math.max(.011, floor * 2.6), loud = r > (on ? t * .7 : t); if (!on && !loud) floor = floor * .94 + r * .06; level(Math.min(1, Math.max(0, r - floor) * 9)); keep.push(x);
      if (!on) { run = loud ? run + ms(x.length) : 0; if (keep.length > 26) keep.shift(); if (run > 90) { on = true; still = 0; began(); } return; }
      still = loud ? 0 : still + ms(x.length); if (loud) hinted = false; else if (pause && !hinted && still > 300) { hinted = true; const mine = keep.length; pause(pcm(keep, ctx.sampleRate), () => { if (!over && hinted && keep.length - mine < 60) end(true); }); } if (still > quiet || ms(keep.length * 1024) > most * 1000) end(true);
    };
    frame = f; if (on) began(); return { finish: () => end(true), stop: () => end(false) };
  }
  // While a bot talks, this learns how loud its own voice comes back through the microphone, and only a clearly louder voice counts as cutting in.
  function guard(barge) { let peak = .012, t = 0, loud = 0; const pre = []; return (x) => { let s = 0; for (const v of x) s += v * v; const r = Math.sqrt(s / x.length), ms = x.length / ctx.sampleRate * 1000; t += ms; pre.push(x); if (pre.length > 34) pre.shift(); if (t < 500) { peak = Math.min(.03, Math.max(peak, r)); } if (r > Math.max(.035, peak * 1.9)) { loud += ms; if (loud > 240) { frame = null; barge([...pre]); } } else { loud = Math.max(0, loud - ms); peak = Math.max(peak * .999, Math.min(r, peak * 1.25)); } }; }
  async function play(data, level = () => {}, { began = () => {}, barge = null } = {}) {
    await wake(); const b = await ctx.decodeAudioData(data); cut();
    return new Promise((ok) => { const s = ctx.createBufferSource(), a = ctx.createAnalyser(), d = new Uint8Array(256); a.fftSize = 512; s.buffer = b; s.connect(a); a.connect(ctx.destination); let raf, over = false; const end = () => { if (over) return; over = true; cancelAnimationFrame(raf); clearTimeout(g); level(0); if (playing?.s === s) playing = null; ok(); }, g = setTimeout(end, b.duration * 1000 + 1500); const look = () => { a.getByteTimeDomainData(d); let m = 0; for (const v of d) m += Math.abs(v - 128); level(Math.min(1, m / d.length / 17)); raf = requestAnimationFrame(look); }; s.onended = end; playing = { s, end }; s.start(); frame = barge && mic ? guard(barge) : frame; began(b.duration); look(); });
  }
  function cut() { const p = playing; playing = null; if (p) { try { p.s.onended = null; p.s.stop(); } catch { /* done */ } p.end(); } }
  // Listens for him while the next line is still being made, so nothing he says in between is lost.
  const watch = (barge) => { if (mic) frame = guard(barge); };
  return { watch, can, wake, open, close, listen, play, cut, live: () => mic?.getAudioTracks()[0]?.readyState === 'live' && !!node && ctx?.state === 'running' };
})();

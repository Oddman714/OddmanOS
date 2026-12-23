// Hearing and speaking, both on this server. Nothing said here goes to a voice company. Runs apart so it can rest, or fail, without touching the OS.
const s = require('sherpa-onnx-node'), path = require('node:path'), D = process.argv[2], N = Math.max(1, Math.min(4, require('node:os').availableParallelism() - 1 || 1));
let ear, mouth;
const hear = () => ear ||= new s.OfflineRecognizer({ modelConfig: { whisper: { encoder: path.join(D, 'hear/base.en-encoder.int8.onnx'), decoder: path.join(D, 'hear/base.en-decoder.int8.onnx') }, tokens: path.join(D, 'hear/base.en-tokens.txt'), numThreads: Math.max(2, N) } });
const say = () => mouth ||= new s.OfflineTts({ model: { supertonic: { durationPredictor: path.join(D, 'say/duration_predictor.int8.onnx'), textEncoder: path.join(D, 'say/text_encoder.int8.onnx'), vectorEstimator: path.join(D, 'say/vector_estimator.int8.onnx'), vocoder: path.join(D, 'say/vocoder.int8.onnx'), ttsJson: path.join(D, 'say/tts.json'), unicodeIndexer: path.join(D, 'say/unicode_indexer.bin'), voiceStyle: path.join(D, 'say/voice.bin') }, numThreads: Math.max(2, N) }, maxNumSentences: 1 });
// Trims the hush at both ends so replies start at once, and leaves a small breath at the end.
const trim = (x, r) => { let a = 0, z = x.length - 1; while (a < z && Math.abs(x[a]) < .006) a++; while (z > a && Math.abs(x[z]) < .006) z--; return x.subarray(Math.max(0, a - Math.round(r * .02)), Math.min(x.length, z + Math.round(r * .16))); };
function wav(x, r) { const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(r, 24); b.writeUInt32LE(r * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40); let m = .05; for (const v of x) { const a = Math.abs(v); if (a > m) m = a; } const g = Math.min(3, .86 / m); for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x[i] * g * 32767))), 44 + i * 2); return b; }
process.on('message', (m) => {
  try {
    if (m.warm) { hear(); say(); return process.send({ id: m.id }); }
    if (m.pcm) {
      const b = Buffer.from(m.pcm), n = b.length >> 1, x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = b.readInt16LE(i * 2) / 32768; const r = hear(), out = [];
      for (let i = 0; i < n; i += 16000 * 28) { const part = x.subarray(i, i + 16000 * 28); if (part.length < 1600) break; const st = r.createStream(); st.acceptWaveform({ samples: Float32Array.from(part), sampleRate: 16000 }); r.decode(st); out.push(r.getResult(st).text.trim()); }
      // On near silence the model makes up a stock phrase or a sound in brackets. Drop those.
      const t = out.join(' ').replace(/[[(][^\])]*[\])]|[♪[\](){}]/g, '').replace(/\s+/g, ' ').trim(); return process.send({ id: m.id, text: !/[\p{L}\p{N}]/u.test(t) || /^(thank you\.?|thanks for watching[.!]?|you|bye\.?|\.+|)$/i.test(t) && n < 16000 * 1.1 ? '' : t });
    }
    const v = (m.speed || 1) * 1.03, a = say().generate({ text: m.text, sid: m.sid, speed: v, enableExternalBuffer: false, generationConfig: new s.GenerationConfig({ sid: m.sid, speed: v, numSteps: 12, extra: { lang: 'en' } }) }); process.send({ id: m.id, wav: wav(trim(a.samples, a.sampleRate), a.sampleRate) });
  } catch (e) { process.send({ id: m.id, error: e.message }); }
});

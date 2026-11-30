// Speech recognition worker: open-source sherpa-onnx (via @sherpaw/asr WebAssembly build)
// + streaming Zipformer CTC Chinese model (int8, ~26 MB), all running on the device.
import { initASRModule, createOnlineRecognizer } from './vendor/sherpaw/index.js';

const MODEL_DIR = new URL('./model/', import.meta.url).href;
const CACHE = 'shadowchinese-model-v1';
let rec = null;

async function fetchCached(url, onBytes) {
  let cache = null;
  try { cache = await caches.open(CACHE); } catch (e) { /* no Cache API */ }
  if (cache) {
    const hit = await cache.match(url);
    if (hit) { const b = new Uint8Array(await hit.arrayBuffer()); onBytes(b.length); return b; }
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed (${res.status}): ${url.split('/').pop()}`);
  const reader = res.body.getReader();
  const parts = []; let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); n += value.length; onBytes(value.length);
  }
  const buf = new Uint8Array(n); let o = 0;
  for (const p of parts) { buf.set(p, o); o += p.length; }
  if (cache) { try { await cache.put(url, new Response(buf)); } catch (e) { /* quota */ } }
  return buf;
}

async function init() {
  const TOTAL = 26.8e6; let got = 0;
  const tick = b => { got += b; self.postMessage({ type: 'progress', value: Math.min(0.99, got / TOTAL) }); };
  const [M, model, tokens] = await Promise.all([
    initASRModule(),
    fetchCached(MODEL_DIR + 'model.int8.onnx', tick),
    fetchCached(MODEL_DIR + 'tokens.txt', tick),
  ]);
  M.FS_createDataFile('/', 'model.onnx', model, true, false, false);
  M.FS_createDataFile('/', 'tokens.txt', tokens, true, false, false);
  rec = createOnlineRecognizer(M, {
    type: 2, // Zipformer2 CTC
    modelConfig: { zipformer2Ctc: { model: '/model.onnx' }, tokens: '/tokens.txt', debug: 0, numThreads: 1 },
    enableEndpoint: 0,
  });
}

function recognize(samples, sampleRate) {
  const s = rec.createStream();
  try {
    s.acceptWaveform(sampleRate, samples);
    s.acceptWaveform(sampleRate, new Float32Array(Math.round(sampleRate * 0.6))); // tail padding
    s.inputFinished();
    while (rec.isReady(s)) rec.decode(s);
    return rec.getResult(s);
  } finally { s.free(); }
}

let ready = null;
self.onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.type === 'init') {
      ready = ready || init();
      await ready;
      self.postMessage({ type: 'ready' });
    } else if (m.type === 'recognize') {
      await ready;
      const t = performance.now();
      const r = recognize(m.samples, m.sampleRate);
      self.postMessage({ type: 'result', id: m.id, text: r.text || '', ms: Math.round(performance.now() - t) });
    }
  } catch (err) {
    ready = null;
    self.postMessage({ type: 'error', id: m.id, message: String(err && err.message || err) });
  }
};

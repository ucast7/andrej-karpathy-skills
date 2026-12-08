// J.A.R.V.I.S. client: orb states, conversation, voice in (Groq Whisper) and voice out (Fish Audio).
const $ = (id) => document.getElementById(id);
const orb = $('orb');
const STATUS_TEXT = {
  idle: 'SYSTEM READY · AWAITING COMMAND',
  listening: 'LISTENING · TAP TO SEND',
  thinking: 'PROCESSING',
  speaking: 'SPEAKING',
};

let systems = {};
let recorder = null;
let currentAudio = null;
let audioCtx = null;

function setState(state, text) {
  orb.dataset.state = state;
  $('status').textContent = text || STATUS_TEXT[state];
  if (state !== 'listening' && state !== 'speaking') setLevel(0);
}
const setLevel = (v) => orb.style.setProperty('--level', Math.min(1, v).toFixed(3));

function log(role, text) {
  const el = document.createElement('div');
  el.className = `msg ${role}`;
  el.textContent = text;
  $('log').append(el);
  $('log').scrollTop = $('log').scrollHeight;
}

async function api(path, options) {
  const res = await fetch(path, options);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res;
}

// Feed an audio node's loudness into --level until stop() is called.
function meter(source) {
  audioCtx ||= new AudioContext();
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 256;
  source(audioCtx).connect(analyser);
  const buf = new Uint8Array(analyser.fftSize);
  let raf;
  const tick = () => {
    analyser.getByteTimeDomainData(buf);
    let sum = 0;
    for (const v of buf) sum += ((v - 128) / 128) ** 2;
    setLevel(Math.sqrt(sum / buf.length) * 4);
    raf = requestAnimationFrame(tick);
  };
  tick();
  return { analyser, stop: () => cancelAnimationFrame(raf) };
}

// ---------- conversation ----------
async function ask(text) {
  log('user', text);
  stopSpeaking();
  setState('thinking');
  try {
    const { reply } = await (await api('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    })).json();
    log('jarvis', reply);
    await speak(reply);
    setState('idle');
  } catch (err) {
    fail(err);
  }
}

function fail(err) {
  console.error(err);
  log('system', err.message);
  setState('error', 'FAULT · ' + err.message.slice(0, 60).toUpperCase());
  setTimeout(() => orb.dataset.state === 'error' && setState('idle'), 6000);
}

// ---------- voice out ----------
async function speak(text) {
  text = text.replace(/[*#`_]/g, ''); // never read markdown symbols aloud
  setState('speaking');
  if (systems.voice === 'online') {
    try {
      const blob = await (await api('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      })).blob();
      return await playAudio(URL.createObjectURL(blob));
    } catch (err) {
      log('system', `Voice unavailable (${err.message}); using browser voice.`);
    }
  }
  return browserSpeak(text);
}

function playAudio(url) {
  return new Promise((resolve) => {
    const audio = (currentAudio = new Audio(url));
    const m = meter((ctx) => {
      const src = ctx.createMediaElementSource(audio);
      src.connect(ctx.destination);
      return src;
    });
    audio.onended = audio.onerror = audio.onpause = () => {
      m.stop();
      currentAudio = null;
      URL.revokeObjectURL(url);
      resolve();
    };
    audio.play().catch(audio.onerror);
  });
}

function browserSpeak(text) {
  if (!('speechSynthesis' in window)) return Promise.resolve();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.voice = speechSynthesis.getVoices().find((v) => /en-GB/i.test(v.lang)) || null;
    u.rate = 1.03;
    // No audio stream to measure here, so pulse on word boundaries.
    u.onboundary = () => { setLevel(0.7); setTimeout(() => setLevel(0.15), 120); };
    u.onend = u.onerror = () => resolve();
    speechSynthesis.speak(u);
  });
}

function stopSpeaking() {
  currentAudio?.pause();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

// ---------- voice in ----------
async function toggleListening() {
  if (recorder) return recorder.stop();
  if (orb.dataset.state === 'speaking') { stopSpeaking(); return; }
  if (orb.dataset.state === 'thinking') return;
  if (systems.ai !== 'online') return fail(new Error('AI core offline'));

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    return fail(new Error('Microphone access denied'));
  }
  const chunks = [];
  recorder = new MediaRecorder(stream);
  const m = meter((ctx) => ctx.createMediaStreamSource(stream));
  recorder.ondataavailable = (e) => chunks.push(e.data);
  recorder.onstop = async () => {
    m.stop();
    stream.getTracks().forEach((t) => t.stop());
    const type = recorder.mimeType;
    recorder = null;
    setState('thinking', 'TRANSCRIBING');
    try {
      const { text } = await (await api('/api/stt', {
        method: 'POST',
        headers: { 'Content-Type': type },
        body: new Blob(chunks, { type }),
      })).json();
      if (text) ask(text);
      else setState('idle', 'NOTHING HEARD · AWAITING COMMAND');
    } catch (err) {
      fail(err);
    }
  };
  recorder.start();
  setState('listening');
}

// ---------- dashboard ----------
const WATCHLIST = ['VOO', 'MSFT', 'QQQ'];
function selectSymbol(sym) {
  $('sym').textContent = sym;
  for (const b of $('tabs').children) b.classList.toggle('on', b.textContent === sym);
}

async function loadStatus() {
  try {
    systems = await (await api('/api/status')).json();
  } catch {
    systems = { ai: 'error', voice: 'error', market: 'error', discord: 'error' };
  }
  const label = { online: ['ONLINE', 'ok'], error: ['ERROR', 'bad'], not_configured: ['NOT CONNECTED', 'off'] };
  const names = { ai: 'AI CORE · GROQ', voice: 'VOICE · FISH AUDIO', market: 'MARKET DATA', discord: 'DISCORD ALERTS' };
  $('systemsList').innerHTML = Object.entries(names)
    .map(([k, name]) => {
      const [text, cls] = label[systems[k]] || label.error;
      return `<div class="row"><span class="label">${name}</span><span class="${cls}">${text}</span></div>`;
    })
    .join('');

  const badge = $('badge');
  const ok = systems.ai === 'online';
  badge.textContent = ok ? 'ONLINE' : 'OFFLINE';
  badge.className = 'badge ' + (ok ? 'online' : 'error');
  if (ok) setState('idle');
  else setState('error', 'AI CORE OFFLINE · CHECK GROQ_API_KEY');
}

for (const sym of WATCHLIST) {
  const b = document.createElement('button');
  b.textContent = sym;
  b.onclick = () => selectSymbol(sym);
  $('tabs').append(b);
}
selectSymbol(WATCHLIST[0]);

orb.onclick = toggleListening;
$('form').onsubmit = (e) => {
  e.preventDefault();
  const text = $('text').value.trim();
  if (!text || orb.dataset.state === 'thinking') return;
  $('text').value = '';
  ask(text);
};
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && document.activeElement !== $('text')) {
    e.preventDefault();
    toggleListening();
  }
});

loadStatus();

// Groq: chat completions (with tool calls) and speech-to-text.
const BASE = 'https://api.groq.com/openai/v1';

const key = () => process.env.GROQ_API_KEY;
export const groqConfigured = () => Boolean(key());

async function check(res) {
  if (res.ok) return res.json();
  const body = await res.text();
  throw new Error(`Groq ${res.status}: ${body.slice(0, 300)}`);
}

export async function chat(messages, tools) {
  const res = await fetch(`${BASE}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
      messages,
      tools,
      temperature: 0.6,
      reasoning_effort: 'low',
    }),
  });
  const data = await check(res);
  return data.choices[0].message;
}

export async function transcribe(audio, mimeType) {
  const ext = mimeType.split('/')[1]?.split(';')[0] || 'webm'; // "audio/webm;codecs=opus" -> "webm"
  const form = new FormData();
  form.append('file', new Blob([audio], { type: mimeType }), `speech.${ext}`);
  form.append('model', process.env.GROQ_STT_MODEL || 'whisper-large-v3-turbo');
  const res = await fetch(`${BASE}/audio/transcriptions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key()}` },
    body: form,
  });
  return (await check(res)).text.trim();
}

export async function ping() {
  const res = await fetch(`${BASE}/models`, { headers: { Authorization: `Bearer ${key()}` } });
  await check(res);
}

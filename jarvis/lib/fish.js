// Fish Audio text-to-speech.
const key = () => process.env.FISH_API_KEY;
export const fishConfigured = () => Boolean(key() && process.env.FISH_VOICE_ID);

export async function speak(text) {
  const res = await fetch('https://api.fish.audio/v1/tts', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key()}`, 'Content-Type': 'application/json', model: 's1' },
    body: JSON.stringify({ text, reference_id: process.env.FISH_VOICE_ID, format: 'mp3' }),
  });
  if (!res.ok) throw new Error(`Fish Audio ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return Buffer.from(await res.arrayBuffer());
}

// Cheapest authenticated call: reads the account's wallet credit.
export async function ping() {
  const res = await fetch('https://api.fish.audio/wallet/self/api-credit', {
    headers: { Authorization: `Bearer ${key()}` },
  });
  if (!res.ok) throw new Error(`Fish Audio ${res.status}`);
}

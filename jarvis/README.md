# J.A.R.V.I.S. — Personal AI Command Center

A local web app: a voice + text assistant with persistent memory, behind the monochrome command-center UI.

## Run

Requires Node.js 21.7+ (no npm packages needed).

```
cp .env.example .env      # then put your keys in .env
npm start
```

Open http://localhost:3000. Tap the orb (or press Space) to talk, tap again to send. Or type in the command bar.

## What works today

| System | Provider | Status |
|---|---|---|
| Conversation | Groq `openai/gpt-oss-120b` | Tested |
| Speech-to-text | Groq `whisper-large-v3-turbo` | Tested |
| Memory (preferences + recent conversation) | `data/memory.json` | Tested |
| Voice output | Fish Audio, voice `FISH_VOICE_ID` | Tested; falls back to the browser's voice if unavailable |
| Market data, news, web research, Discord alerts, computer control | — | Not connected; JARVIS says so instead of inventing data |

The Systems panel in the UI shows each integration's live status (`/api/status` makes a real authenticated call for each configured one).

## Orb states

`idle` breathing · `listening` rings follow mic level · `thinking` rotating arcs · `speaking` pulses with the audio · `error` restrained red ring.

## Layout

```
server.js          HTTP server + /api routes (status, chat, stt, tts, memory)
lib/assistant.js   persona, memory tools (remember/forget), tool-call loop
lib/groq.js        Groq chat + transcription
lib/fish.js        Fish Audio TTS
lib/memory.js      JSON-file memory
public/            UI (index.html, style.css, app.js)
```

New capabilities (market data, Discord, research) are added as a `lib/` module plus a tool in `lib/assistant.js`.

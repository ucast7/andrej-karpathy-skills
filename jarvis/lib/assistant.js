// JARVIS conversation logic: persona, memory, and tool calls.
import { chat } from './groq.js';

const PERSONA = `You are J.A.R.V.I.S., the user's personal AI command center.
Voice: professional, analytical, concise, intelligent, occasionally dry wit. Address the user naturally; "sir" is fine sparingly.
Never announce that you are an AI or language model. Do not repeat information the user already has.
Replies are often spoken aloud: keep them short (1-4 sentences) unless the user asks for depth. Write plain text only: no markdown (no **, #, tables or bullet lists).
Honesty rules:
- You have NO live market data, news, web search, Discord, or computer control connected yet. Never invent prices, quotes, headlines or alerts.
  If asked for them, say which data source is not connected yet, then offer what you can do (analysis framework, questions to ask, general knowledge with its date caveat).
- When analysing a trade, weigh entry, downside/stop, position size, market conditions and the user's stated criteria. This is analysis, not financial advice; say so briefly only when a real decision is at stake.
Memory: when the user states a lasting preference or fact about themselves (holdings, risk tolerance, schedule, how they like answers), call the remember tool. Use forget when they ask you to drop something.`;

const TOOLS = [
  {
    type: 'function',
    function: {
      name: 'remember',
      description: 'Store a lasting fact or preference about the user for future conversations.',
      parameters: {
        type: 'object',
        properties: { fact: { type: 'string', description: 'One short self-contained sentence.' } },
        required: ['fact'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'forget',
      description: 'Remove a previously remembered fact. Pass the exact text of the fact.',
      parameters: {
        type: 'object',
        properties: { fact: { type: 'string' } },
        required: ['fact'],
      },
    },
  },
];

export async function respond(memory, userText, now = new Date()) {
  const facts = memory.facts();
  const system =
    `${PERSONA}\n\nCurrent date and time: ${now.toString()}.` +
    (facts.length ? `\n\nWhat you remember about the user:\n- ${facts.join('\n- ')}` : '');
  const messages = [{ role: 'system', content: system }, ...memory.history(), { role: 'user', content: userText }];

  for (let step = 0; step < 4; step++) {
    const msg = await chat(messages, TOOLS);
    if (!msg.tool_calls?.length) {
      const reply = (msg.content || '').trim();
      memory.addTurn(userText, reply);
      return reply;
    }
    messages.push({ role: 'assistant', content: msg.content || '', tool_calls: msg.tool_calls });
    for (const call of msg.tool_calls) {
      const { fact } = JSON.parse(call.function.arguments || '{}');
      if (call.function.name === 'remember') memory.remember(fact);
      if (call.function.name === 'forget') memory.forget(fact);
      messages.push({ role: 'tool', tool_call_id: call.id, content: 'done' });
    }
  }
  throw new Error('Assistant did not finish after several tool calls');
}

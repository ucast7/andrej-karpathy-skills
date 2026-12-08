// Persistent memory: remembered facts plus recent conversation, stored as JSON.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const MAX_HISTORY = 40; // messages kept on disk and sent as context

export function createMemory(file) {
  let state = { facts: [], history: [] };
  try {
    state = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    // first run: no memory file yet
  }
  const save = () => {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(state, null, 2));
  };
  return {
    facts: () => state.facts,
    history: () => state.history,
    remember(fact) {
      if (!state.facts.includes(fact)) state.facts.push(fact);
      save();
    },
    forget(fact) {
      state.facts = state.facts.filter((f) => f !== fact);
      save();
    },
    addTurn(user, assistant) {
      state.history.push({ role: 'user', content: user }, { role: 'assistant', content: assistant });
      state.history = state.history.slice(-MAX_HISTORY);
      save();
    },
    clearHistory() {
      state.history = [];
      save();
    },
  };
}

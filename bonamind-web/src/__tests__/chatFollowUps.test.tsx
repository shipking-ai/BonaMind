import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';

const ai = vi.hoisted(() => ({ reply: [] as string[], sent: [] as Array<{ messages: Array<{ role: string; content: string }> }> }));
vi.mock('../services/api/bonaAiService', () => ({
  bonaAiClient: {
    async *streamChatCompletion(options: { messages: Array<{ role: string; content: string }> }) {
      ai.sent.push(options);
      if (ai.reply.length === 0) throw new Error('AI request failed');
      yield* ai.reply;
    },
  },
}));

import { useAIChat, type Message } from '../hooks/useAIChat';
import SuggestedPrompts from '../components/chat/SuggestedPrompts';
import { IOSChatView } from '../components/ios/IOSChatView';
import { buildSystemPrompt } from '../lib/chat-prompts';

const context = { deckId: 'd', deckName: 'JS', deckCardCount: 1, cardsDueToday: 0, weakCards: [] };
const LINE = '[[next: Can const objects change? | Show me a let example | Quiz me on const]]';

beforeEach(() => { ai.reply = []; ai.sent = []; window.localStorage.clear(); });
afterEach(cleanup);

async function ask() {
  const hook = renderHook(() => useAIChat(context));
  await act(async () => { await hook.result.current.sendMessage('What is const?'); });
  return hook.result;
}

describe('follow-ups from Prof. Linnea', () => {
  it('are asked for in both modes', () => {
    for (const mode of ['study', 'companion'] as const) {
      expect(buildSystemPrompt({ ...context, mode })).toContain('[[next: ');
    }
  });

  it('come off the answer and onto the message', async () => {
    ai.reply = ['const is **fixed**.\n\n[[ne', LINE.slice(4)];
    const chat = await ask();
    const answer = chat.current.messages[1];
    expect(answer.content).toBe('const is **fixed**.');
    expect(answer.followUps).toEqual(['Can const objects change?', 'Show me a let example', 'Quiz me on const']);
  });

  it('do not end up in the last answer of a quiz', async () => {
    ai.reply = [`Q1: Which is fixed?\nA. let\nB. const\n\n${LINE}`];
    const chat = await ask();
    expect(chat.current.messages[1].quizBlock?.options).toEqual(['let', 'const']);
  });

  it('are not offered after a failed answer', async () => {
    const chat = await ask();
    const { container } = render(<SuggestedPrompts messages={chat.current.messages} onSelect={() => {}} />);
    expect(container.querySelectorAll('button')).toHaveLength(0);
  });
});

const message = (over: Partial<Message>): Message => ({
  id: 'a', role: 'assistant', content: 'One\n- two\n- three\n- four', rawContent: '', hasSaveCard: false, timestamp: new Date(), ...over,
});

describe('suggestion buttons', () => {
  it('show and send exactly what Prof. Linnea suggested', () => {
    const onSelect = vi.fn();
    render(<SuggestedPrompts messages={[message({ followUps: ['Can const objects change?'] })]} onSelect={onSelect} />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    fireEvent.click(screen.getByText('Can const objects change?'));
    expect(onSelect).toHaveBeenCalledWith('Can const objects change?');
  });

  it('fall back to ones that fit any answer, for chats saved before this', () => {
    render(<SuggestedPrompts messages={[message({})]} onSelect={() => {}} />);
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Explain it more simply', 'Give me an example', 'Quiz me on this',
    ]);
  });

  it('offer help, not the answer, while a quiz question is open', () => {
    const quizBlock = { question: 'Which?', options: ['a', 'b'], correctIndex: 0 };
    render(<SuggestedPrompts messages={[message({ quizBlock })]} onSelect={() => {}} />);
    expect(screen.getByText('Give me a hint')).toBeTruthy();
    expect(screen.queryByText('Quiz me on this')).toBeNull();
  });
});

describe('the iPhone layout', () => {
  const props = {
    messages: [message({ id: 'u', role: 'user', content: 'What is const?' }), message({ content: 'It is fixed.', followUps: ['Can const objects change?'] })],
    isStreaming: false, input: '', setInput: () => {}, onSend: () => {}, onSendPrompt: vi.fn(), onAbort: () => {},
    onNewChat: () => {}, onSaveCard: () => {}, onAnswerQuiz: () => {}, onMakeCard: async () => true, decks: [],
    selectedDeckId: '', onSelectDeck: () => {}, starters: [], listening: false, liveTranscript: '', onToggleMic: () => {},
    onHoldStart: () => {}, onHoldEnd: () => {}, speaking: false, onToggleSpeaking: () => {}, voicePlaying: false,
  };

  it.each(['Talk', 'Notebook', 'Cards'])('offers them in %s', async (mode) => {
    props.onSendPrompt.mockClear();
    render(<IOSChatView {...props} />);
    fireEvent.click(screen.getByRole('tab', { name: mode }));
    fireEvent.click(await screen.findByRole('button', { name: 'Can const objects change?' }));
    expect(props.onSendPrompt).toHaveBeenCalledWith('Can const objects change?');
  });

  it('hides them while she is answering', () => {
    render(<IOSChatView {...props} isStreaming />);
    expect(screen.queryByRole('button', { name: 'Can const objects change?' })).toBeNull();
  });
});

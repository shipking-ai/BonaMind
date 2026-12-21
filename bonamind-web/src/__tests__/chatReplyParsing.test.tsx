import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';

const ai = vi.hoisted(() => ({ reply: [] as string[] }));
vi.mock('../services/api/bonaAiService', () => ({
  bonaAiClient: {
    async *streamChatCompletion() {
      yield* ai.reply;
    },
  },
}));

import { useAIChat, type Message } from '../hooks/useAIChat';
import { parseQuizBlock, parseSaveCards, proposedCards } from '../lib/chatReplyParser';
import QuizBlock from '../components/chat/QuizBlock';
import ChatMessage from '../components/chat/ChatMessage';
import { IOSChatView } from '../components/ios/IOSChatView';

const context = { deckId: 'd', deckName: 'Bio', deckCardCount: 1, cardsDueToday: 0, weakCards: [] };
const QUIZ = "Let's check.\n\nQ1: What makes ATP?\nA) Ribosome\nB) Mitochondria\nC) Nucleus\nD) Golgi body";
const card = (term: string, definition: string) =>
  JSON.stringify({ save_card: true, term, definition });

beforeEach(() => { ai.reply = []; window.localStorage.clear(); });
afterEach(cleanup);

async function reply(text: string) {
  ai.reply = [text];
  const hook = renderHook(() => useAIChat(context));
  await act(async () => { await hook.result.current.sendMessage('Quiz me'); });
  return hook.result.current.messages[1];
}

describe('quiz questions in a reply', () => {
  it('are found when the options are written A) to D), as the prompt asks', () => {
    const quiz = parseQuizBlock(QUIZ);
    expect(quiz?.question).toBe('What makes ATP?');
    expect(quiz?.options).toEqual(['Ribosome', 'Mitochondria', 'Nucleus', 'Golgi body']);
  });

  it('are still found when the options are written A. to D.', () => {
    expect(parseQuizBlock('Q1: Which is fixed?\nA. let\nB. const')?.options).toEqual(['let', 'const']);
  });

  it('have no right answer until Prof. Linnea grades one', () => {
    expect(parseQuizBlock(QUIZ)?.correctIndex).toBeUndefined();
  });

  it('do not treat a bold option as the right one', () => {
    const quiz = parseQuizBlock('Q1: Pick one\nA) **Ribosome**\nB) Mitochondria');
    expect(quiz?.correctIndex).toBeUndefined();
    expect(quiz?.options).toEqual(['Ribosome', 'Mitochondria']);
  });

  it('use an option marked correct, without the mark', () => {
    const quiz = parseQuizBlock('Q1: Pick one\nA) Ribosome\nB) Mitochondria ✓');
    expect(quiz?.correctIndex).toBe(1);
    expect(quiz?.options[1]).toBe('Mitochondria');
  });

  it('are not made from a numbered list', () => {
    expect(parseQuizBlock('Steps:\n1. Glycolysis\n2. Krebs cycle\n3. Electron transport')).toBeUndefined();
  });

  it('are not made from letters out of order', () => {
    expect(parseQuizBlock('Notes\nB) one\nD) two')).toBeUndefined();
  });

  it('become tappable and leave the reply text, not shown twice', async () => {
    const answer = await reply(QUIZ);
    expect(answer.quizBlock?.options).toHaveLength(4);
    expect(answer.quizBlock?.correctIndex).toBeUndefined();
    expect(answer.content).toBe("Let's check.");
  });
});

describe('the quiz block', () => {
  it('sends the tapped option', () => {
    const onAnswer = vi.fn();
    render(<QuizBlock question="What makes ATP?" options={['Ribosome', 'Mitochondria']} onAnswer={onAnswer} />);
    fireEvent.click(screen.getByRole('button', { name: /Mitochondria/ }));
    expect(onAnswer).toHaveBeenCalledWith(1);
  });

  it('never calls an answer right or wrong when it does not know', () => {
    render(<QuizBlock question="What makes ATP?" options={['Ribosome', 'Mitochondria']} userAnswer={0} onAnswer={() => {}} />);
    expect(screen.queryByText('Correct')).toBeNull();
    expect(screen.queryByText(/correct answer was/)).toBeNull();
    expect(screen.getByText(/Prof\. Linnea will check/)).toBeTruthy();
  });

  it('still grades when the right answer is known', () => {
    render(<QuizBlock question="Q" options={['a', 'b']} correctIndex={1} userAnswer={0} onAnswer={() => {}} />);
    expect(screen.getByText('The correct answer was: b')).toBeTruthy();
  });
});

describe('flashcards Prof. Linnea proposes', () => {
  const three = `Here are three.\n\n${card('ATP', 'The cell\'s energy.')}\n${card('ADP', 'ATP after use.')}\n${card('NADH', 'An electron carrier.')}`;

  it('are all found and all taken out of the text', () => {
    const { text, cards } = parseSaveCards(three);
    expect(cards.map((c) => c.term)).toEqual(['ATP', 'ADP', 'NADH']);
    expect(text).toBe('Here are three.');
  });

  it('keep quotes inside the definition', () => {
    const { cards } = parseSaveCards(card('Idiom', 'Say "hi" to it.'));
    expect(cards).toEqual([{ term: 'Idiom', definition: 'Say "hi" to it.' }]);
  });

  it('are all on the message, with no JSON left in the reply', async () => {
    const answer = await reply(three);
    expect(answer.content).not.toContain('save_card');
    expect(proposedCards(answer)).toHaveLength(3);
    expect(answer.hasSaveCard).toBe(true);
  });

  it('can each be saved from the chat', () => {
    const onSaveCard = vi.fn(async () => true);
    const message: Message = {
      id: 'm', role: 'assistant', content: 'Here are two.', rawContent: '', hasSaveCard: true, timestamp: new Date(),
      saveCards: [{ term: 'ATP', definition: 'Energy.' }, { term: 'ADP', definition: 'Spent ATP.' }],
    };
    render(<ChatMessage message={message} isStreaming={false} onSaveCard={onSaveCard} onAnswerQuiz={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Save “ADP”' }));
    expect(onSaveCard).toHaveBeenCalledWith('m', 'ADP', 'Spent ATP.');
    expect(screen.getByRole('button', { name: 'Save “ATP”' })).toBeTruthy();
  });

  it('from chats saved before this can still be saved', () => {
    const old = { saveCardData: { term: 'ATP', definition: 'Energy.' } } as Message;
    expect(proposedCards(old)).toEqual([{ term: 'ATP', definition: 'Energy.' }]);
  });

  it('can each be saved in the iPhone notebook', () => {
    const onMakeCard = vi.fn(async () => true);
    const messages: Message[] = [
      { id: 'u', role: 'user', content: 'Cards please', rawContent: '', hasSaveCard: false, timestamp: new Date() },
      {
        id: 'a', role: 'assistant', content: 'Here are two.', rawContent: '', hasSaveCard: true, timestamp: new Date(),
        saveCards: [{ term: 'ATP', definition: 'Energy.' }, { term: 'ADP', definition: 'Spent ATP.' }],
      },
    ];
    render(
      <IOSChatView
        messages={messages} isStreaming={false} input="" setInput={() => {}} onSend={() => {}} onSendPrompt={() => {}}
        onAbort={() => {}} onNewChat={() => {}} onAnswerQuiz={() => {}} onMakeCard={onMakeCard} decks={[]}
        selectedDeckId="" onSelectDeck={() => {}} starters={[]} listening={false} liveTranscript=""
        onToggleMic={() => {}} onHoldStart={() => {}} onHoldEnd={() => {}} speaking={false}
        onToggleSpeaking={() => {}} voicePlaying={false}
      />,
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Notebook' }));
    fireEvent.click(screen.getByRole('button', { name: /Save “ADP”/ }));
    expect(onMakeCard).toHaveBeenCalledWith('ADP', 'Spent ATP.');
  });
});

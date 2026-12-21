import type { Message } from '../hooks/useAIChat';

/** For answers that came without follow-ups. These fit any answer, unlike a guess at the topic. */
const ANY_ANSWER = ['Explain it more simply', 'Give me an example', 'Quiz me on this'];
const OPEN_QUIZ = ['Give me a hint', 'Explain the question', 'Skip this one'];

/** What the student could say next: Prof. Linnea's own suggestions for her latest answer. */
export function followUpsFor(messages: readonly Message[]): string[] {
  const last = messages[messages.length - 1];
  if (!last || last.role !== 'assistant' || last.failed || !last.content) return [];
  if (last.followUps?.length) return last.followUps;
  return last.quizBlock && last.quizBlock.userAnswer === undefined ? OPEN_QUIZ : ANY_ANSWER;
}

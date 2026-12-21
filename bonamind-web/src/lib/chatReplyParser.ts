/**
 * Turns parts of Prof. Linnea's reply into things the chat can act on:
 * a multiple-choice question the student can tap, and the flashcards she
 * proposes. Both are taken out of the reply text so they don't show twice.
 */

export interface QuizBlock {
  question: string;
  options: string[];
  /** Only set when the reply marks an option as correct. Usually unknown:
   *  the prompt tells her to wait for the answer and grade it next turn. */
  correctIndex?: number;
  userAnswer?: number;
}

export interface ProposedCard {
  term: string;
  definition: string;
}

/** `A) text`, `A. text`, `(A) text`, optionally wrapped in `**`. */
const OPTION = /^\**\(?([A-D])[.)]\**\s+(.+)$/;
const CORRECT_MARK = /\s*(?:✓|✔|✅|\(correct\))\s*/gi;

/**
 * Finds one multiple-choice question: a question line followed by options
 * lettered from A in order (A, B, C, D; at least two). Numbered lists and
 * stray lettered lines are left alone. Returns the reply text without the
 * question and its options.
 */
export function parseQuizBlock(content: string): (QuizBlock & { text: string }) | undefined {
  const lines = content.split('\n');

  for (let start = 0; start < lines.length; start++) {
    const first = lines[start].trim().match(OPTION);
    if (!first || first[1] !== 'A') continue;

    let questionLine = start - 1;
    while (questionLine >= 0 && !lines[questionLine].trim()) questionLine--;
    if (questionLine < 0) continue;

    const options: string[] = [];
    let correctIndex: number | undefined;
    let end = start;
    for (let i = start; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const match = line.match(OPTION);
      if (!match || match[1].charCodeAt(0) - 65 !== options.length) break;
      CORRECT_MARK.lastIndex = 0;
      if (CORRECT_MARK.test(match[2])) correctIndex = options.length;
      options.push(cleanOption(match[2]));
      end = i;
    }
    if (options.length < 2) continue;

    const question = lines[questionLine].trim().replace(/\*\*/g, '').replace(/^Q\d*\s*[:.)]?\s*/i, '').trim();
    if (!question) continue;

    const text = [...lines.slice(0, questionLine), ...lines.slice(end + 1)]
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    return { question, options, correctIndex, text };
  }
  return undefined;
}

function cleanOption(raw: string): string {
  return raw.replace(CORRECT_MARK, ' ').replace(/\*\*/g, '').trim();
}

/** A `{"save_card": true, ...}` block on one line, as the prompt asks for. */
const SAVE_CARD_BLOCK = /\{\s*"save_card"\s*:[^\n]*\}/g;

/** Takes every proposed flashcard out of the reply, in order. */
export function parseSaveCards(content: string): { text: string; cards: ProposedCard[] } {
  const cards: ProposedCard[] = [];
  const text = content
    .replace(SAVE_CARD_BLOCK, (block) => {
      const card = readCard(block);
      if (!card) return block;
      cards.push(card);
      return '';
    })
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return { text, cards };
}

function readCard(block: string): ProposedCard | undefined {
  try {
    const value: unknown = JSON.parse(block);
    if (!value || typeof value !== 'object') return undefined;
    const { save_card, term, definition } = value as Record<string, unknown>;
    if (save_card !== true || typeof term !== 'string' || typeof definition !== 'string') return undefined;
    if (!term.trim() || !definition.trim()) return undefined;
    return { term: term.trim(), definition: definition.trim() };
  } catch {
    return undefined;
  }
}

/** The cards a message proposes. Chats saved before multi-card replies kept one in `saveCardData`. */
export function proposedCards(message: {
  saveCards?: ProposedCard[];
  saveCardData?: ProposedCard;
}): ProposedCard[] {
  if (message.saveCards?.length) return message.saveCards;
  return message.saveCardData ? [message.saveCardData] : [];
}

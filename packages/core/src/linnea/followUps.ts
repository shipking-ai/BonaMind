/**
 * Follow-up buttons under Prof. Linnea's replies.
 *
 * She writes them herself, as a hidden last line of each reply, so they fit
 * what was just said and cost no extra request. Every surface asks for the
 * line with FOLLOW_UP_RULES and takes it off again with splitFollowUps.
 */
import type { Card } from '../types';

const MAX_FOLLOW_UPS = 3;
/** Asked for: 40 characters. Accepted: a little over, but never a sentence that would not fit a button. */
const MAX_LENGTH = 60;

export const FOLLOW_UP_RULES = `FOLLOW-UP BUTTONS (every reply, whatever the mode or shape):
End with one extra last line in exactly this form:
[[next: first | second | third]]
The app hides that line and shows the three as buttons. Tapping one sends it to you as the student's next message.
- Write each as the student would say it to you, 2 to 6 words, 40 characters at most.
- Make them about THIS conversation: name the actual topic, e.g. "Why can't const be reassigned?" or "Quiz me on closures". Never something that would fit any answer, like "Tell me more".
- Make them different from each other: go deeper, see it in practice, test myself.
- If your reply asks the student a question, never put its answer or an answer option in a button. Offer help instead, e.g. "Give me a hint about scope".
- Write all three in the language the student is writing in, never a mix.`;

const COMPLETE = /\s*[*_`]*\[\[\s*next:([^\]]*)\]\][*_`]*/i;
/** The line while it is still arriving: "[", "[[", "[[ne", "[[next: Why is…". */
const PARTIAL = /\s*(?:^|\n)[ \t]*[*_`]*\[(?:\[(?:\s*(?:n|ne|nex|next|next:[^\]]*\]?)?)?)?$/i;

export function splitFollowUps(reply: string): { text: string; followUps: string[] } {
  const line = COMPLETE.exec(reply);
  if (!line) return { text: reply.replace(PARTIAL, ''), followUps: [] };

  const followUps: string[] = [];
  for (const part of line[1].split('|')) {
    const option = part.replace(/^[\s\d.)*_`"“”-]+(?=\D)|[\s*_`"“”]+$/g, '').trim();
    if (option && option.length <= MAX_LENGTH && !followUps.includes(option)) followUps.push(option);
  }
  return {
    text: (reply.slice(0, line.index) + reply.slice(line.index + line[0].length)).trimEnd(),
    followUps: followUps.slice(0, MAX_FOLLOW_UPS),
  };
}

/** The reply as she wrote it. Seeing the line in the history keeps her writing it. */
export function withFollowUps(text: string, followUps: readonly string[] = []): string {
  return followUps.length ? `${text}\n\n[[next: ${followUps.join(' | ')}]]` : text;
}

/** Replies to linneaOpening, which offers a fix when there is a weak card. */
export function linneaOpeningFollowUps(weak: Pick<Card, 'front' | 'lapses'>[]): string[] {
  return weak.length ? ['Yes, give me the fix', 'Quiz me on it'] : [];
}

import { expect, it } from 'vitest';
import { FOLLOW_UP_RULES, linneaOpeningFollowUps, splitFollowUps, withFollowUps } from '../src';

const ANSWER = 'const cannot be reassigned.';
const LINE = '[[next: Can const objects change? | Show me a let example | Quiz me on const]]';
const THREE = ['Can const objects change?', 'Show me a let example', 'Quiz me on const'];

it('takes the follow-ups off the end of a reply', () => {
  expect(splitFollowUps(`${ANSWER}\n\n${LINE}`)).toEqual({ text: ANSWER, followUps: THREE });
});

it('never shows the line while it is still being written', () => {
  const reply = `${ANSWER}\n\n${LINE}`;
  for (let end = ANSWER.length; end <= reply.length; end++) {
    expect(splitFollowUps(reply.slice(0, end)).text.trimEnd()).toBe(ANSWER);
  }
});

it('leaves ordinary brackets alone', () => {
  for (const text of ['Use arr[0] here', 'A grid: [[1, 2], [3, 4]]', 'See [1]', 'Matrix [[nextRow]]']) {
    expect(splitFollowUps(text)).toEqual({ text, followUps: [] });
  }
});

it('copes with the decoration models add', () => {
  expect(splitFollowUps('Hi.\n\n**[[next: **Why?** | "Give me a hint" | 3. Why? ]]**')).toEqual({
    text: 'Hi.',
    followUps: ['Why?', 'Give me a hint'],
  });
  expect(splitFollowUps('Hi.\n`[[Next: Why is that?]]`').followUps).toEqual(['Why is that?']);
});

it('keeps what comes after the line', () => {
  expect(splitFollowUps(`${ANSWER}\n${LINE}\n{"save_card": true}`).text).toBe(`${ANSWER}\n{"save_card": true}`);
});

it('offers at most three, and none that would not fit a button', () => {
  expect(splitFollowUps('Hi.\n[[next: a1 | b2 | c3 | d4]]').followUps).toEqual(['a1', 'b2', 'c3']);
  expect(splitFollowUps(`Hi.\n[[next: ${'long '.repeat(20)} | Why?]]`).followUps).toEqual(['Why?']);
});

it('puts the line back so she sees her own format in the history', () => {
  expect(splitFollowUps(withFollowUps(ANSWER, THREE))).toEqual({ text: ANSWER, followUps: THREE });
  expect(withFollowUps(ANSWER, [])).toBe(ANSWER);
});

it('opens with replies that fit the opening line', () => {
  expect(linneaOpeningFollowUps([{ front: 'Mitosis', lapses: 3 }])).toEqual(['Yes, give me the fix', 'Quiz me on it']);
  expect(linneaOpeningFollowUps([])).toEqual([]);
});

it('shows the exact format in the rules', () => {
  expect(FOLLOW_UP_RULES).toContain('[[next: ');
});

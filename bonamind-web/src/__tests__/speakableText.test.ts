import { describe, it, expect } from 'vitest';
import { speakableText } from '../services/voice/speakableText';
import { splitForSpeech } from '../services/voice/aiVoice';

// The AI voice invents speech when it is handed symbols: it read "**Closure**"
// as "Okay, and that was comfortable recording this one". Everything spoken
// goes through speakableText, which leaves only words.
describe('speakableText', () => {
  it.each([
    ['plain text is untouched', 'What is osmosis?', 'What is osmosis?'],
    ['apostrophes survive', "It's Newton's law.", "It's Newton's law."],
    ['bold', '**Closure**', 'Closure'],
    ['italic and code', '*Can you* define `const`?', 'Can you define const?'],
    ['headings and lists', '# Cells\n- nucleus\n- ribosome', 'Cells. nucleus. ribosome'],
    ['links', 'See [the docs](https://example.com/a_b)', 'See the docs'],
    ['formatting tags', 'H<sub>2</sub>O<br>is <b>water</b>', 'H 2 O. is water'],
    ['a named HTML tag is content', 'What does <div> do?', 'What does div do?'],
    ['arrays', '[2, 4, 6]', '2, 4, 6'],
    ['a method call', 'What does `[1, 2, 3].map(x => x * 2)` return?', 'What does 1, 2, 3, dot map, x arrow x times 2, return?'],
    ['strict equality', "typeof null === 'object'", 'typeof null strictly equals object'],
    ['property access', 'console.log prints', 'console dot log prints'],
    ['abbreviations are not property access', 'e.g. a cat', 'e.g. a cat'],
    ['decimals', 'Pi is 3.14', 'Pi is 3.14'],
    ['subscripts', 'H₂O', 'H 2 O'],
    ['superscripts', 'E = mc²', 'E equals mc squared'],
    ['reaction arrows', 'A + B → C', 'A plus B to C'],
    ['comparisons', 'x <= 5 && y != 3', 'x is less than or equal to 5 and y does not equal 3'],
    ['LaTeX', '$\\frac{a}{b} \\times \\pi^{2}$', 'a over b times pi squared'],
    ['money is not LaTeX', 'It costs $5 or $10', 'It costs $5 or $10'],
    ['blanks', 'The ____ is the powerhouse', 'The blank is the powerhouse'],
    ['snake case', 'user_id', 'user id'],
    ['emoji', 'Great job 🎉', 'Great job'],
    ['emoji with a skin tone', 'Great job 👍🏽', 'Great job'],
    ['nothing speakable', '** **', ''],
  ])('%s', (_name, input, expected) => {
    expect(speakableText(input)).toBe(expected);
  });

  it('leaves no markup for the voice to trip over', () => {
    const messy = '> ## **Q:** `arr[0] === {a: 1}` | _why_ ~~no~~ \\ # * ` ^';
    expect(speakableText(messy)).not.toMatch(/[*`#_~|\\^[\]{}<>=]/);
  });
});

describe('splitForSpeech', () => {
  it('does not break decimals or drop leading punctuation', () => {
    expect(splitForSpeech('Pi is 3.14 today.')).toEqual(['Pi is 3.14 today.']);
  });
});

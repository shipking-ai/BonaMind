import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { renderMarkdown } from '../components/chat/ChatMessage';

function show(markdown: string) {
  const { container } = render(<div>{renderMarkdown(markdown)}</div>);
  return {
    text: (container.textContent ?? '').replace(/\s+/g, ' ').trim(),
    all: (tag: string) => [...container.querySelectorAll(tag)].map((el) => el.textContent),
  };
}

describe('chat message formatting', () => {
  it('formats text that follows a heading on the next line', () => {
    const out = show('**Guiding question:**\n*Can you recall the difference between `var` and `const`?*');
    expect(out.text).toBe('Guiding question: Can you recall the difference between var and const?');
    expect(out.all('strong')).toEqual(['Guiding question:']);
    expect(out.all('code')).toEqual(['var', 'const']);
    expect(out.all('em')).toHaveLength(1);
  });

  it('formats bold text that comes before code', () => {
    const out = show('a **plastic bin** (`var`) and a **drawer** (`let`)');
    expect(out.text).toBe('a plastic bin (var) and a drawer (let)');
    expect(out.all('strong')).toEqual(['plastic bin', 'drawer']);
  });

  it('formats bold letters inside words', () => {
    const out = show('**V**ar = **V**ague');
    expect(out.text).toBe('Var = Vague');
    expect(out.all('strong')).toEqual(['V', 'V']);
  });

  it('keeps symbols inside code and in sums as written', () => {
    const out = show('`a ** b` is power, and 2 * 3 * 4 = 24');
    expect(out.text).toBe('a ** b is power, and 2 * 3 * 4 = 24');
    expect(out.all('em')).toEqual([]);
  });
});

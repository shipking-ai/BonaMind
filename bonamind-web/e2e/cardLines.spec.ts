import { expect, test, type Page } from '@playwright/test';
import { DECK_ID, mockWorkspace, type MockWorkspaceOptions } from './mockWorkspace';

/**
 * The words on a paper card sit on its lines, however many lines of text there
 * are, however tall the card is, and on both sides of it.
 *
 * `.ruled-text` draws the lines from the text itself (index.css), so this
 * measures where each row of words lands against the line drawn under it.
 */
const TEXTS = {
  'one line': 'Osmosis?',
  'two lines': 'What is long-term potentiation, and why does it matter?',
  'three or more': 'Describe how the sodium-potassium pump keeps the resting membrane potential of a neuron, step by step.',
  'scrolls on a phone': 'Explain each stage of cellular respiration in order. '.repeat(14).trim(),
};

/** How far each row's baseline is above the line below it, in px. */
async function gaps(page: Page, text: string) {
  return page.evaluate((wanted) => {
    const el = [...document.querySelectorAll<HTMLElement>('.ruled-text')].find(
      (node) => node.textContent?.trim() === wanted,
    );
    if (!el) return null;
    const step = parseFloat(getComputedStyle(el, '::before').backgroundSize.split(' ')[1]);
    const line = parseFloat(getComputedStyle(el).getPropertyValue('--rule-at') || '28');
    // A zero-size inline-block sits on the baseline of the row it is in.
    const probe = document.createElement('span');
    probe.style.cssText = 'display:inline-block;width:0;height:0';
    el.prepend(probe);
    const baseline = probe.offsetTop + probe.offsetHeight;
    probe.remove();
    const rowHeight = parseFloat(getComputedStyle(el).lineHeight);
    const rows = Math.round(el.offsetHeight / rowHeight);
    return {
      rows,
      wholeRows: el.offsetHeight === rows * rowHeight,
      gaps: Array.from({ length: rows }, (_, i) => line + i * step - (baseline + i * rowHeight)),
    };
  }, text);
}

async function openCard(page: Page, front: string, back: string, options: MockWorkspaceOptions) {
  await mockWorkspace(page.context(), { ...options, card: { front, back } });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/dashboard/study/${DECK_ID}`, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.ruled-text').first()).toBeVisible({ timeout: 40_000 });
}

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

for (const platform of ['web', 'ios'] as const) {
  for (const [name, text] of Object.entries(TEXTS)) {
    test(`${platform}: ${name}`, async ({ page }) => {
      const answer = `${text} (answer)`;
      await openCard(page, text, answer, { platform });

      const check = async (words: string, side: string) => {
        const found = await gaps(page, words);
        expect(found, `${side} is ruled text`).not.toBeNull();
        expect(found!.wholeRows, `${side} is a whole number of rows`).toBe(true);
        for (const gap of found!.gaps) {
          expect(gap, `${side}: the line is just under the words`).toBeGreaterThanOrEqual(1);
          expect(gap, `${side}: the line is just under the words`).toBeLessThanOrEqual(6);
        }
      };

      await check(text, 'question');
      if (platform === 'web') await page.getByTestId('study-card').click();
      else await page.locator('.ios-card-wrap').click();
      await expect(page.locator('.ruled-text', { hasText: '(answer)' })).toBeVisible();
      await check(answer, 'answer');
    });
  }
}

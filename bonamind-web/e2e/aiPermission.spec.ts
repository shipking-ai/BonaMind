import { expect, test, type Page } from '@playwright/test';
import { mockWorkspace } from './mockWorkspace';

/**
 * The iPhone app asks before study data goes to an AI company. This sends a
 * real chat message through the real screens and watches for the request.
 */
test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

function watchAi(page: Page): string[] {
  const sent: string[] = [];
  page.on('request', (request) => {
    if (/\/api\/ai\//.test(request.url())) sent.push(request.url());
  });
  return sent;
}

const messageBox = (page: Page) => page.getByPlaceholder(/ask prof\. linnea|ask in the margin/i).first();

async function askLinnea(page: Page, question: string) {
  const box = messageBox(page);
  await expect(box).toBeVisible({ timeout: 40_000 });
  await box.fill(question);
  await box.press('Enter');
}

const sheet = (page: Page) => page.getByRole('dialog', { name: /allow ai features/i });

for (const [width, height] of [[390, 844], [320, 568]] as const) {
  test(`asks before the first message, and fits ${width}x${height}`, async ({ page }, info) => {
    await mockWorkspace(page.context(), { platform: 'ios' });
    await page.setViewportSize({ width, height });
    const sent = watchAi(page);
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Linnea', exact: true }).click({ timeout: 40_000 });
    // Chat can open on voice, where the keyboard is one tap away.
    const type = page.getByRole('button', { name: 'Type instead' });
    await expect(type.or(messageBox(page)).first()).toBeVisible({ timeout: 40_000 });
    if (await type.isVisible()) await type.click();
    await askLinnea(page, 'Why is the sky blue?');

    await expect(sheet(page)).toBeVisible({ timeout: 20_000 });
    expect(sent).toEqual([]);
    await page.screenshot({ path: info.outputPath('permission.png') });

    // Both answers can be reached, the lower one by scrolling if need be.
    const allow = sheet(page).getByRole('button', { name: 'Allow', exact: true });
    await allow.scrollIntoViewIfNeeded();
    for (const button of [allow, sheet(page).getByRole('button', { name: 'Not Now' })]) {
      const at = await button.boundingBox();
      expect(at!.x).toBeGreaterThanOrEqual(0);
      expect(at!.x + at!.width).toBeLessThanOrEqual(width);
      expect(at!.y + at!.height).toBeLessThanOrEqual(height);
    }

    await sheet(page).getByRole('button', { name: 'Not Now' }).click();
    await expect(page.getByText(/this uses ai, which is off/i).first()).toBeVisible();
    expect(sent).toEqual([]);

    await askLinnea(page, 'Please explain it');
    await sheet(page).getByRole('button', { name: 'Allow', exact: true }).click();
    await expect.poll(() => sent.length).toBeGreaterThan(0);
  });
}

test('Settings turns it on through the same question, and off again', async ({ page }) => {
  await mockWorkspace(page.context(), { platform: 'ios' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard/settings', { waitUntil: 'domcontentloaded' });
  const toggle = page.getByRole('switch', { name: 'Allow AI Features' });
  await expect(toggle).toHaveAttribute('aria-checked', 'false', { timeout: 40_000 });
  await toggle.click();
  await sheet(page).getByRole('button', { name: 'Allow', exact: true }).click();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await expect(sheet(page)).toHaveCount(0);
});

import { expect, test, type Page } from '@playwright/test';
import { CARD_ID, CLASS_ID, DECK_ID, mockWorkspace, type MockWorkspaceOptions } from './mockWorkspace';
import { measureFit } from './measureFit';

/**
 * Every main screen has to fit every window: nothing slides sideways, no text
 * or button is cut off, and no button stays under something else. Each page is
 * opened once and then resized, which is also what rotating a phone or
 * dragging a window does.
 *
 * Signed-in pages use a sample account (mockWorkspace), so this needs no
 * database. To see what a failure means, open the page at the size it names.
 */
type Size = [width: number, height: number];

const PHONES: Size[] = [[320, 568], [360, 740], [390, 844]];
const SIDEWAYS: Size = [844, 390];
const FOLDABLE: Size = [720, 840];
const TABLET: Size = [1024, 768];

const SIZES: Record<string, Size[]> = {
  web: [...PHONES, SIDEWAYS, FOLDABLE, TABLET, [1440, 900], [2560, 1440]],
  android: [...PHONES, SIDEWAYS, FOLDABLE],
  // The iPhone app does not rotate; the iPad app does.
  ios: [...PHONES, TABLET],
  // The smallest is the window's minimum size in tauri.conf.json.
  windows: [[500, 480], [720, 600], [1280, 720], [2560, 1440]],
};

const PUBLIC = ['/', '/auth', '/about', '/download', '/docs', '/terms', '/privacy'];
const SCREENS = [
  '/dashboard',
  '/dashboard/decks',
  `/dashboard/study/${DECK_ID}`,
  '/dashboard/chat',
  '/dashboard/generator',
  '/dashboard/study-tools',
  '/dashboard/classes',
  `/dashboard/classes/${CLASS_ID}`,
  '/dashboard/settings',
  '/dashboard/settings/all',
  `/deck/${DECK_ID}`,
];

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

async function settle(page: Page) {
  await page.waitForFunction(() => {
    const loader = document.querySelector('.loader-mask');
    return document.body.innerText.trim().length > 20
      && (!loader || loader.classList.contains('is-ready'))
      && !document.querySelector('[aria-busy="true"]');
  }, undefined, { timeout: 40_000 });
  await page.waitForTimeout(500);
}

async function expectFits(page: Page, sizes: Size[], where: string) {
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(250);
    const problems = await measureFit(page);
    expect
      .soft(problems.map((p) => `${p.kind}: ${p.what} — ${p.detail}`), `${where} at ${width}x${height}`)
      .toEqual([]);
  }
}

function fits(name: string, path: string, options: MockWorkspaceOptions = {}) {
  test(`${name} ${path}`, async ({ context, page }) => {
    const sizes = SIZES[options.platform ?? 'web'];
    await mockWorkspace(context, options);
    await page.setViewportSize({ width: sizes[0][0], height: sizes[0][1] });
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await settle(page);
    expect(new URL(page.url()).pathname, 'the page itself opened, not a redirect').toBe(path);
    await expectFits(page, sizes, `${name} ${path}`);
  });
}

test.describe('fits every screen', () => {
  for (const path of PUBLIC) fits('web', path, { signedIn: false });
  fits('web', '/subscribe', { subscription: 'none' });
  for (const path of [...SCREENS, `/dashboard/spark/${CARD_ID}`]) fits('web', path);
  for (const path of ['/admin', '/admin/users', '/admin/settings']) fits('web', path, { role: 'owner' });
  for (const platform of ['android', 'ios', 'windows'] as const) {
    for (const path of SCREENS) fits(platform, path, { platform });
  }

  test('a long chat, and the message box under it', async ({ context, page }) => {
    await mockWorkspace(context);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/dashboard/chat', { waitUntil: 'domcontentloaded' });
    await settle(page);
    const box = page.locator('textarea').first();
    await box.fill(`Explain ${'averylongwordwithoutanyspaces'.repeat(6)}`);
    await box.press('Enter');
    await expect(page.getByText('ACE inhibitors').last()).toBeVisible();
    await page.waitForTimeout(500);
    await expectFits(page, [[390, 844], [320, 568], SIDEWAYS, [1440, 900]], 'chat with replies');
  });

  test('the chat menu opens in front of the page', async ({ context, page }) => {
    await mockWorkspace(context);
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/dashboard/chat', { waitUntil: 'domcontentloaded' });
    await settle(page);
    await page.getByRole('button', { name: 'More options' }).click();
    // A real click fails if anything is drawn over the option.
    await page.getByRole('button', { name: /Hype Coach/ }).click({ timeout: 5_000 });
    await page.keyboard.press('Escape');
  });
});

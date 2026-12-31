import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { gotoApp } from './gotoApp';
import { mockWorkspace } from './mockWorkspace';

/**
 * Right after signing in, the app has to ask the server which plan the person
 * is on. Until it hears back it must not treat them as having none: people who
 * had paid saw the subscribe page flash before their dashboard.
 */
test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

/** Answer the plan check slowly, so there is a moment when it is unknown. */
async function slowPlanCheck(context: BrowserContext, status: 'active' | 'none') {
  let asked = 0;
  await context.route((url) => url.pathname === '/api/subscription', async (route) => {
    asked += 1;
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status }) });
  });
  return () => asked;
}

/** Every path the app shows, including ones it leaves straight away. */
function recordPaths(page: Page): string[] {
  const paths: string[] = [];
  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame()) paths.push(new URL(frame.url()).pathname);
  });
  return paths;
}

async function signIn(page: Page) {
  await gotoApp(page, '/auth');
  await page.getByRole('button', { name: 'Sign In', exact: true }).last().click({ timeout: 40_000 });
  await page.getByLabel('Email').fill('person@example.com');
  await page.locator('input[type="password"]').first().fill('sample-password');
  await page.locator('input[type="password"]').first().press('Enter');
}

test('someone with a plan goes straight to the dashboard', async ({ page, context }) => {
  await mockWorkspace(context, { signedIn: false });
  const asked = await slowPlanCheck(context, 'active');
  const paths = recordPaths(page);
  await signIn(page);
  await expect(page.getByText('Spanish A2').first()).toBeVisible({ timeout: 30_000 });
  expect(asked()).toBeGreaterThan(0);
  expect(paths).toContain('/dashboard');
  expect(paths).not.toContain('/subscribe');
});

test('someone without a plan still gets the subscribe page', async ({ page, context }) => {
  await mockWorkspace(context, { signedIn: false, subscription: 'none' });
  await slowPlanCheck(context, 'none');
  await signIn(page);
  await expect(page).toHaveURL(/\/subscribe/, { timeout: 30_000 });
});

test('coming back to the window does not blank the page', async ({ page, context }) => {
  await mockWorkspace(context);
  const asked = await slowPlanCheck(context, 'active');
  await gotoApp(page, '/dashboard');
  const deck = page.getByText('Spanish A2').first();
  await expect(deck).toBeVisible({ timeout: 40_000 });
  const before = asked();
  // Supabase announces the same person as signed in again on every return.
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange', { bubbles: true })));
  await expect.poll(asked, { timeout: 10_000 }).toBeGreaterThan(before);
  expect(await deck.isVisible()).toBe(true);
});

import { expect, test, type Page } from '@playwright/test';
import { mockWorkspace } from './mockWorkspace';

/**
 * The microphone in the iPhone app's chat, against a stand-in for the phone's
 * recogniser. Like the real one, it hands over the final words a moment after
 * it is told to stop.
 */
test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

/** Enough for three lines on a phone. */
const LIVE_WORDS = 'what is a neuron and how does it pass a signal along to the next one when I am trying to remember something new';

async function openChat(page: Page, blocked = false) {
  await mockWorkspace(page.context(), { platform: 'ios' });
  await page.context().addInitScript(({ isBlocked, LIVE_WORDS }) => {
    type Listener = (e: Record<string, unknown>) => void;
    const listeners = new Map<string, Listener>();
    let session = '';
    const emit = (name: string, e: Record<string, unknown> = {}) =>
      listeners.forEach((fn, id) => id.startsWith(`${name}#`) && fn({ session, ...e }));

    // The shape Capacitor's native bridge gives the page for a real plugin.
    const cap = (window as unknown as { Capacitor: Record<string, unknown> }).Capacitor;
    const method = (name: string, rtype = 'promise') => ({ name, rtype });
    cap.PluginHeaders = [
      {
        name: 'BonaListen',
        methods: [method('start'), method('stop'), method('abort'), method('addListener', 'callback'), method('removeListener', 'callback')],
      },
    ];
    cap.nativeCallback = async (_plugin: string, name: string, options: { eventName: string; callbackId?: string }, fn: Listener) => {
      if (name === 'removeListener') return void listeners.delete(options.callbackId ?? '');
      const id = `${options.eventName}#${listeners.size}-${Math.random()}`;
      listeners.set(id, fn);
      return id;
    };
    cap.nativePromise = async (_plugin: string, name: string, options: { session: string }) => {
      if (name === 'start') {
        if (isBlocked) throw Object.assign(new Error('denied'), { code: 'not-allowed' });
        session = options.session;
        emit('start');
        setTimeout(() => emit('partial', { text: LIVE_WORDS }), 200);
      } else if (name === 'stop') {
        setTimeout(() => {
          emit('final', { text: 'what is a neuron' });
          emit('end');
        }, 1000);
      }
    };
  }, { isBlocked: blocked, LIVE_WORDS });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Linnea', exact: true }).click({ timeout: 40_000 });
  // Chat can open on voice, where the keyboard is one tap away.
  const type = page.getByRole('button', { name: 'Type instead' });
  const mic = page.getByRole('button', { name: 'Dictate' });
  await expect(type.or(mic).first()).toBeVisible({ timeout: 40_000 });
  if (await type.isVisible()) await type.click();
  await mic.click();
}

test('dictated words show in full, then land in the message box', async ({ page }, info) => {
  await openChat(page);
  const box = page.getByPlaceholder(/listening/i);
  await expect(box).toHaveValue(LIVE_WORDS);
  // All of it is on screen, not just the first line.
  expect(await box.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  await page.screenshot({ path: info.outputPath('live.png') });
  await page.getByRole('button', { name: 'Stop dictation' }).click();
  await expect(page.getByPlaceholder(/ask in the margin/i)).toHaveValue('what is a neuron');
  await expect(page.getByRole('button', { name: 'Send' })).toBeVisible();
});

test('a blocked microphone is explained', async ({ page }, info) => {
  await openChat(page, true);
  const message = page.getByText(/turn both on in settings/i);
  await expect(message).toBeVisible();
  await page.screenshot({ path: info.outputPath('blocked.png') });
});

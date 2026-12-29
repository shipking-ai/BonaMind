/**
 * Google sign-in in the phone apps, against the real auth library.
 *
 * The provider's page opens in the system browser sheet and comes back through
 * bonamind://auth/callback. Any app or web page can open that link, so a
 * callback only counts while this app is waiting for one, and it carries a
 * one-time code that is useless without the secret kept here.
 */
import { createClient } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const browser = vi.hoisted(() => ({ open: vi.fn(async () => {}), close: vi.fn(async () => {}) }));
const main = vi.hoisted(() => ({ setSession: vi.fn() }));

vi.mock('../lib/nativeShim', () => ({ Browser: browser }));
vi.mock('../services/database/supabase', () => ({
  supabase: { auth: main },
  createSupabaseClient: (options: object) => createClient('https://example.supabase.co', 'anon', options),
}));

const CALLBACK = 'bonamind://auth/callback';
const encode = (value: object) => btoa(JSON.stringify(value)).replace(/=+$/, '');
const accessToken = [encode({ alg: 'HS256', typ: 'JWT' }), encode({ sub: 'user-1', exp: 4102444800 }), 'sig'].join('.');
const user = (metadata: object) => ({
  id: 'user-1', aud: 'authenticated', app_metadata: {}, user_metadata: metadata, created_at: '2026-01-01T00:00:00Z',
});

let metadata: object;
let exchangeStatus: number;
const fetchMock = vi.fn(async () =>
  new Response(
    JSON.stringify(
      exchangeStatus === 200
        ? { access_token: accessToken, refresh_token: 'refresh-1', expires_in: 3600, token_type: 'bearer', user: user(metadata) }
        : { code: 'flow_state_expired', message: 'expired' },
    ),
    { status: exchangeStatus, headers: { 'content-type': 'application/json' } },
  ),
);

async function load() {
  vi.resetModules();
  return import('../lib/nativeOAuth');
}

beforeEach(() => {
  metadata = { onboarding_completed: true };
  exchangeStatus = 200;
  vi.stubGlobal('fetch', fetchMock);
  main.setSession.mockResolvedValue({ data: { user: user(metadata) }, error: null });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  window.localStorage.clear();
});

describe('starting', () => {
  it('opens Google in the browser sheet, asking for a code sent back to the app', async () => {
    const { startNativeGoogleSignIn } = await load();
    await startNativeGoogleSignIn();

    expect(browser.open).toHaveBeenCalledTimes(1);
    const url = new URL((browser.open.mock.calls[0] as unknown as [{ url: string }])[0].url);
    expect(url.searchParams.get('provider')).toBe('google');
    expect(url.searchParams.get('redirect_to')).toBe(CALLBACK);
    expect(url.searchParams.get('code_challenge')).toBeTruthy();
  });
});

describe('coming back', () => {
  it('trades the code for a session, hands it to the app and closes the sheet', async () => {
    const { startNativeGoogleSignIn, finishNativeSignIn } = await load();
    await startNativeGoogleSignIn();

    expect(await finishNativeSignIn(`${CALLBACK}?code=abc`)).toBe('/dashboard');

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain('grant_type=pkce');
    expect(JSON.parse(String(init.body))).toMatchObject({ auth_code: 'abc', code_verifier: expect.any(String) });
    expect(main.setSession).toHaveBeenCalledWith({ access_token: accessToken, refresh_token: 'refresh-1' });
    expect(browser.close).toHaveBeenCalled();
  });

  it('sends a new account to onboarding', async () => {
    metadata = {};
    main.setSession.mockResolvedValue({ data: { user: user({}) }, error: null });
    const { startNativeGoogleSignIn, finishNativeSignIn } = await load();
    await startNativeGoogleSignIn();
    expect(await finishNativeSignIn(`${CALLBACK}?code=abc`)).toBe('/onboarding');
  });

  it('still finishes when the phone closed the app in the meantime', async () => {
    const before = await load();
    await before.startNativeGoogleSignIn();
    const after = await load();
    expect(await after.finishNativeSignIn(`${CALLBACK}?code=abc`)).toBe('/dashboard');
  });

  it('leaves no copy of the session behind', async () => {
    const { startNativeGoogleSignIn, finishNativeSignIn } = await load();
    await startNativeGoogleSignIn();
    await finishNativeSignIn(`${CALLBACK}?code=abc`);
    expect(JSON.stringify({ ...window.localStorage })).not.toContain('refresh-1');
    expect(window.localStorage.length).toBe(0);
  });

  it('uses a link once: iOS delivers the one that launched the app twice', async () => {
    const { startNativeGoogleSignIn, finishNativeSignIn } = await load();
    await startNativeGoogleSignIn();
    const results = await Promise.all([
      finishNativeSignIn(`${CALLBACK}?code=abc`),
      finishNativeSignIn(`${CALLBACK}?code=abc`),
    ]);
    expect(results).toEqual(['/dashboard', null]);
    expect(await finishNativeSignIn(`${CALLBACK}?code=abc`)).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('ignores a callback nobody asked for', async () => {
    const { finishNativeSignIn } = await load();
    expect(await finishNativeSignIn(`${CALLBACK}?code=someone-elses`)).toBeNull();
    expect(await finishNativeSignIn(`${CALLBACK}?error=access_denied`)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(main.setSession).not.toHaveBeenCalled();
  });

  it('never accepts tokens in the link', async () => {
    const { startNativeGoogleSignIn, finishNativeSignIn } = await load();
    await startNativeGoogleSignIn();
    expect(await finishNativeSignIn(`${CALLBACK}#access_token=${accessToken}&refresh_token=x`)).toBe('/auth?error=oauth');
    expect(main.setSession).not.toHaveBeenCalled();
  });

  it.each([
    ['cancelled at Google', `${CALLBACK}?error=access_denied`, 200, null],
    ['the code was refused', `${CALLBACK}?code=abc`, 400, null],
    ['the app could not take the session', `${CALLBACK}?code=abc`, 200, new Error('nope')],
  ])('says so when %s', async (_name, url, status, sessionError) => {
    exchangeStatus = status;
    main.setSession.mockResolvedValue({ data: { user: null }, error: sessionError });
    const { startNativeGoogleSignIn, finishNativeSignIn } = await load();
    await startNativeGoogleSignIn();
    expect(await finishNativeSignIn(url)).toBe('/auth?error=oauth');
    expect(browser.close).toHaveBeenCalled();
  });
});

describe('isAuthCallback', () => {
  it('matches only the callback', async () => {
    const { isAuthCallback } = await load();
    expect(isAuthCallback(`${CALLBACK}?code=a`)).toBe(true);
    expect(isAuthCallback('bonamind://auth/callback-other?code=a')).toBe(false);
    expect(isAuthCallback('bonamind://app/dashboard')).toBe(false);
    expect(isAuthCallback('https://bonamind.app/auth/callback?code=a')).toBe(false);
    expect(isAuthCallback('not a url')).toBe(false);
  });
});

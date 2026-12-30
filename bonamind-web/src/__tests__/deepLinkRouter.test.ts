import { describe, it, expect, vi } from 'vitest';
import { routeDeepLink } from '../desktop/deepLinkRouter';

type Exchange = { data?: { user?: { user_metadata?: Record<string, unknown> } | null }; error: unknown };
const returning = { user: { user_metadata: { onboarding_completed: true } } };
const deps = () => ({
  navigate: vi.fn(),
  exchangeCode: vi.fn(async (): Promise<Exchange> => ({ data: returning, error: null })),
});

describe('routeDeepLink', () => {
  it('opens allowlisted app routes', async () => {
    const d = deps();
    await expect(routeDeepLink('auramind://app/study', d)).resolves.toBe('navigated'); // legacy-name: ok
    expect(d.navigate).toHaveBeenCalledWith('/dashboard/study');
  });

  it('ignores routes outside the allowlist', async () => {
    const d = deps();
    await expect(routeDeepLink('auramind://app/admin/users', d)).resolves.toBe('ignored'); // legacy-name: ok
    expect(d.navigate).not.toHaveBeenCalled();
  });

  it('finishes sign-in with the PKCE code', async () => {
    const d = deps();
    await expect(routeDeepLink('auramind://auth/callback?code=abc', d)).resolves.toBe('signed-in'); // legacy-name: ok
    expect(d.exchangeCode).toHaveBeenCalledWith('abc');
    expect(d.navigate).toHaveBeenCalledWith('/dashboard');
  });

  it('finishes sign-in from a bonamind:// callback too', async () => {
    const d = deps();
    await expect(routeDeepLink('bonamind://auth/callback?code=def', d)).resolves.toBe('signed-in');
    expect(d.exchangeCode).toHaveBeenCalledWith('def');
  });

  it('takes a new account to the welcome steps', async () => {
    const d = deps();
    d.exchangeCode.mockResolvedValueOnce({ data: { user: { user_metadata: {} } }, error: null });
    await routeDeepLink('bonamind://auth/callback?code=new-account', d);
    expect(d.navigate).toHaveBeenCalledWith('/onboarding');
  });

  // With the app already open, Windows hands the same link over twice: once
  // from the deep-link plugin and once from the single-instance one.
  it('uses a sign-in link once, even when it arrives twice', async () => {
    const d = deps();
    d.exchangeCode
      .mockResolvedValueOnce({ data: returning, error: null })
      .mockResolvedValue({ error: new Error('code already used') });
    const url = 'bonamind://auth/callback?code=twice';
    await expect(Promise.all([routeDeepLink(url, d), routeDeepLink(url, d)])).resolves.toEqual(['signed-in', 'ignored']);
    await expect(routeDeepLink(url, d)).resolves.toBe('ignored');
    expect(d.exchangeCode).toHaveBeenCalledTimes(1);
    expect(d.navigate.mock.calls).toEqual([['/dashboard']]);
  });

  it('a failed or refused sign-in returns to the sign-in page', async () => {
    const d = deps();
    d.exchangeCode.mockResolvedValueOnce({ error: new Error('bad verifier') });
    await expect(routeDeepLink('auramind://auth/callback?code=forged', d)).resolves.toBe('sign-in-failed'); // legacy-name: ok
    expect(d.navigate).toHaveBeenLastCalledWith('/auth?error=oauth');
    const d2 = deps();
    await expect(routeDeepLink('auramind://auth/callback?error=access_denied', d2)).resolves.toBe('sign-in-failed'); // legacy-name: ok
    expect(d2.exchangeCode).not.toHaveBeenCalled();
  });
});

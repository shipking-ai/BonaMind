/** Sign in with Apple: iPhone only, and hidden until the build turns it on. */
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ platform: 'ios', flag: 'true' as string | undefined }));
const plugin = vi.hoisted(() => ({ signIn: vi.fn() }));
const auth = vi.hoisted(() => ({ signInWithIdToken: vi.fn(), updateUser: vi.fn() }));

vi.mock('@capacitor/core', async (original) => ({
  ...(await original<object>()),
  registerPlugin: (name: string) => (name === 'BonaAppleSignIn' ? plugin : {}),
}));
vi.mock('../lib/platform', () => ({
  isNativeApp: () => state.platform !== 'web',
  isIOSApp: () => state.platform === 'ios',
  isDesktopApp: () => false,
  isAppShell: () => state.platform !== 'web',
}));
vi.mock('../lib/env', () => ({
  readClientEnv: (name: string) => (name === 'VITE_APPLE_SIGN_IN' ? state.flag : undefined),
  APP_VERSION: '0',
}));
vi.mock('../lib/nativeOAuth', () => ({ startNativeGoogleSignIn: vi.fn() }));
vi.mock('../services/database/supabase', () => ({ supabase: { auth } }));
vi.mock('../services/analytics/analyticsService', () => ({
  analyticsService: { track: vi.fn(), identify: vi.fn(), trackFunnel: vi.fn() },
}));
vi.mock('../components/auth/TurnstileWidget', () => ({ default: () => null, isTurnstileEnabled: () => false }));

import AuthPage from '../components/auth/AuthPage';

const apple = () => screen.queryByRole('button', { name: /continue with apple/i });
const Where = () => <output data-testid="at">{useLocation().pathname}</output>;
const open = () =>
  render(
    <MemoryRouter initialEntries={['/auth?mode=login']}>
      <Routes>
        <Route path="/auth" element={<AuthPage />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  state.platform = 'ios';
  state.flag = 'true';
  plugin.signIn.mockResolvedValue({ identityToken: 'apple-token', nonce: 'raw-nonce' });
  auth.signInWithIdToken.mockResolvedValue({
    data: { user: { user_metadata: { onboarding_completed: true } } },
    error: null,
  });
  auth.updateUser.mockResolvedValue({ data: {}, error: null });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('the button', () => {
  it('shows on iPhone when the build turns it on', () => {
    open();
    expect(apple()).toBeTruthy();
  });

  it('stays hidden without the flag, and off iPhone', () => {
    state.flag = undefined;
    open();
    expect(apple()).toBeNull();
    for (const platform of ['android', 'web']) {
      cleanup();
      state.flag = 'true';
      state.platform = platform;
      open();
      expect(apple(), platform).toBeNull();
    }
  });
});

describe('signing in', () => {
  it("trades Apple's token for a session and opens the app", async () => {
    open();
    fireEvent.click(apple()!);
    await waitFor(() => expect(screen.getByTestId('at').textContent).toBe('/dashboard'));
    expect(auth.signInWithIdToken).toHaveBeenCalledWith({ provider: 'apple', token: 'apple-token', nonce: 'raw-nonce' });
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it('keeps the name, which Apple sends only the first time', async () => {
    plugin.signIn.mockResolvedValue({ identityToken: 't', nonce: 'n', givenName: 'Ada', familyName: 'Lovelace' });
    auth.signInWithIdToken.mockResolvedValue({ data: { user: { user_metadata: {} } }, error: null });
    open();
    fireEvent.click(apple()!);
    await waitFor(() => expect(screen.getByTestId('at').textContent).toBe('/onboarding'));
    expect(auth.updateUser).toHaveBeenCalledWith({ data: { full_name: 'Ada Lovelace' } });
  });

  it('never replaces a name the account already has', async () => {
    plugin.signIn.mockResolvedValue({ identityToken: 't', nonce: 'n', givenName: 'Ada' });
    auth.signInWithIdToken.mockResolvedValue({
      data: { user: { user_metadata: { full_name: 'Countess', onboarding_completed: true } } },
      error: null,
    });
    open();
    fireEvent.click(apple()!);
    await waitFor(() => expect(screen.getByTestId('at').textContent).toBe('/dashboard'));
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it('still signs in when saving the name fails', async () => {
    plugin.signIn.mockResolvedValue({ identityToken: 't', nonce: 'n', givenName: 'Ada' });
    auth.signInWithIdToken.mockResolvedValue({ data: { user: { user_metadata: {} } }, error: null });
    auth.updateUser.mockRejectedValue(new Error('offline'));
    open();
    fireEvent.click(apple()!);
    await waitFor(() => expect(screen.getByTestId('at').textContent).toBe('/onboarding'));
  });

  it("says nothing when the person closes Apple's sheet", async () => {
    plugin.signIn.mockRejectedValue(Object.assign(new Error('The sheet was closed'), { code: 'canceled' }));
    open();
    fireEvent.click(apple()!);
    await waitFor(() => expect((apple() as HTMLButtonElement).disabled).toBe(false));
    expect(auth.signInWithIdToken).not.toHaveBeenCalled();
    expect(screen.queryByText(/sheet was closed|failed/i)).toBeNull();
  });

  it('shows why it failed', async () => {
    auth.signInWithIdToken.mockResolvedValue({ data: { user: null }, error: new Error('Provider not enabled') });
    open();
    fireEvent.click(apple()!);
    expect(await screen.findByText('Provider not enabled')).toBeTruthy();
  });
});

/** The Google button in the phone apps, and the link that finishes it. */
import React from 'react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const shell = vi.hoisted(() => ({ native: true, desktop: false }));
const oauth = vi.hoisted(() => ({ start: vi.fn(), finish: vi.fn() }));
const app = vi.hoisted(() => ({
  launchUrl: undefined as string | undefined,
  open: undefined as undefined | ((event: { url: string }) => void),
}));

vi.mock('../lib/platform', () => ({
  isNativeApp: () => shell.native,
  isIOSApp: () => shell.native,
  isDesktopApp: () => shell.desktop,
  isAppShell: () => shell.native || shell.desktop,
}));
vi.mock('../lib/nativeShim', () => ({
  Capacitor: { isNativePlatform: () => shell.native, getPlatform: () => (shell.native ? 'ios' : 'web') },
  App: {
    getLaunchUrl: async () => (app.launchUrl ? { url: app.launchUrl } : undefined),
    addListener: async (name: string, fn: (event: { url: string }) => void) => {
      if (name === 'appUrlOpen') app.open = fn;
      return { remove: async () => {} };
    },
    exitApp: vi.fn(),
  },
  Preferences: { get: async () => ({ value: null }), remove: async () => {}, keys: async () => ({ keys: [] }) },
  StatusBar: { setStyle: async () => {}, setBackgroundColor: async () => {} },
  Style: { Dark: 'DARK' },
}));
vi.mock('../lib/nativeOAuth', () => ({
  startNativeGoogleSignIn: oauth.start,
  finishNativeSignIn: oauth.finish,
  isAuthCallback: (url: string) => url.startsWith('bonamind://auth/callback'),
}));
vi.mock('../services/database/supabase', () => ({ supabase: { auth: {} } }));
vi.mock('../services/analytics/analyticsService', () => ({
  analyticsService: { track: vi.fn(), identify: vi.fn(), trackFunnel: vi.fn() },
}));
vi.mock('../components/auth/TurnstileWidget', () => ({ default: () => null, isTurnstileEnabled: () => false }));
vi.mock('../lib/playEngagement', () => ({ initPlayEngagement: vi.fn() }));
vi.mock('../lib/dynamicColor', () => ({ initDynamicColor: vi.fn() }));
vi.mock('../lib/bonaDevice', () => ({ setKeepAwake: vi.fn(async () => {}) }));

import AuthPage from '../components/auth/AuthPage';
import NativeRuntime from '../components/native/NativeRuntime';

const google = () => screen.queryByRole('button', { name: /continue with google/i });
const notion = () => screen.queryByRole('button', { name: /continue with notion/i });
const openAuth = (at = '/auth?mode=login') =>
  render(<MemoryRouter initialEntries={[at]}><AuthPage /></MemoryRouter>);

beforeEach(() => {
  shell.native = true;
  shell.desktop = false;
  app.launchUrl = undefined;
  app.open = undefined;
  oauth.start.mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('sign-in page', () => {
  it('offers Google, not Notion, in the phone apps', () => {
    openAuth();
    expect(google()).toBeTruthy();
    expect(notion()).toBeNull();
    expect(screen.queryByText(/isn.t supported in the app/i)).toBeNull();
  });

  it('starts the in-app flow, and the button works again if the sheet is closed', async () => {
    openAuth();
    fireEvent.click(google()!);
    await waitFor(() => expect(oauth.start).toHaveBeenCalledTimes(1));
    await waitFor(() => expect((google() as HTMLButtonElement).disabled).toBe(false));
  });

  it('shows why it could not start', async () => {
    oauth.start.mockRejectedValue(new Error('No connection'));
    openAuth();
    fireEvent.click(google()!);
    expect(await screen.findByText('No connection')).toBeTruthy();
  });

  it('says a sign-in did not finish', () => {
    openAuth('/auth?error=oauth');
    expect(screen.getByText(/sign-in didn.t finish/i)).toBeTruthy();
  });

  it('keeps both on the website, and neither in a Windows app without the flag', () => {
    shell.native = false;
    openAuth();
    expect(google()).toBeTruthy();
    expect(notion()).toBeTruthy();
    cleanup();
    shell.desktop = true;
    openAuth();
    expect(google()).toBeNull();
  });
});

describe('the link back into the app', () => {
  const Where = () => <output data-testid="at">{useLocation().pathname + useLocation().search}</output>;
  const run = () =>
    render(
      <MemoryRouter initialEntries={['/auth']}>
        <NativeRuntime />
        <Routes><Route path="*" element={<Where />} /></Routes>
      </MemoryRouter>,
    );
  const at = () => screen.getByTestId('at').textContent;

  it('finishes the sign-in and goes where it says', async () => {
    oauth.finish.mockResolvedValue('/dashboard');
    run();
    await waitFor(() => expect(app.open).toBeTruthy());
    app.open!({ url: 'bonamind://auth/callback?code=abc' });
    await waitFor(() => expect(at()).toBe('/dashboard'));
    expect(oauth.finish).toHaveBeenCalledWith('bonamind://auth/callback?code=abc');
  });

  it('finishes one that started the app', async () => {
    app.launchUrl = 'bonamind://auth/callback?code=abc';
    oauth.finish.mockResolvedValue('/onboarding');
    run();
    await waitFor(() => expect(at()).toBe('/onboarding'));
  });

  it('stays put for a callback nobody asked for', async () => {
    oauth.finish.mockResolvedValue(null);
    run();
    await waitFor(() => expect(app.open).toBeTruthy());
    app.open!({ url: 'bonamind://auth/callback?code=stray' });
    await waitFor(() => expect(oauth.finish).toHaveBeenCalled());
    expect(at()).toBe('/auth');
  });

  it('Android opens the app for the callback link', () => {
    const manifest = readFileSync(path.resolve(__dirname, '../../android/app/src/main/AndroidManifest.xml'), 'utf8');
    expect(manifest).toMatch(/android:scheme="bonamind" android:host="auth" android:path="\/callback"/);
  });
});

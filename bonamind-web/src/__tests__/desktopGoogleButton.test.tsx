/** Google and Notion on the Windows app's sign-in page. */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

const env = vi.hoisted(() => ({ oauth: 'true' as string | undefined }));
const signInWithOAuth = vi.hoisted(() => vi.fn());

vi.mock('../lib/platform', () => ({
  isNativeApp: () => false,
  isIOSApp: () => false,
  isDesktopApp: () => true,
  isAppShell: () => true,
}));
vi.mock('../lib/env', () => ({
  readClientEnv: (name: string) => (name === 'VITE_DESKTOP_OAUTH' ? env.oauth : undefined),
}));
vi.mock('../services/database/supabase', () => ({ supabase: { auth: { signInWithOAuth } } }));
vi.mock('../services/analytics/analyticsService', () => ({
  analyticsService: { track: vi.fn(), identify: vi.fn(), trackFunnel: vi.fn() },
}));
vi.mock('../components/auth/TurnstileWidget', () => ({ default: () => null, isTurnstileEnabled: () => false }));

import AuthPage from '../components/auth/AuthPage';

const button = (name: RegExp) => screen.queryByRole('button', { name });
const openAuth = () => render(<MemoryRouter initialEntries={['/auth?mode=login']}><AuthPage /></MemoryRouter>);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
  env.oauth = 'true';
});

describe('sign-in page in the Windows app', () => {
  it('is switched on in the Windows build', () => {
    const file = readFileSync(path.resolve(__dirname, '../../.env.desktop'), 'utf8');
    expect(file).toMatch(/^VITE_DESKTOP_OAUTH=true\r?$/m);
  });

  it.each([
    [/continue with google/i, 'google'],
    [/continue with notion/i, 'notion'],
  ])('%s opens in the browser and returns to the app', async (name, provider) => {
    signInWithOAuth.mockResolvedValue({ data: { url: 'https://accounts.example.com/start' }, error: null });
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    openAuth();
    fireEvent.click(button(name)!);
    await waitFor(() => expect(open).toHaveBeenCalledWith('https://accounts.example.com/start', '_blank'));
    expect(signInWithOAuth).toHaveBeenCalledWith({
      provider,
      options: { redirectTo: 'bonamind://auth/callback', skipBrowserRedirect: true },
    });
    expect((button(name) as HTMLButtonElement).disabled).toBe(false);
  });

  it('stays hidden when switched off', () => {
    env.oauth = undefined;
    openAuth();
    expect(button(/continue with google/i)).toBeNull();
    expect(button(/continue with notion/i)).toBeNull();
  });
});

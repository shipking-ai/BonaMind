/**
 * Google sign-in for the phone apps.
 *
 * Google refuses to run inside an app's own web view, so its page opens in the
 * system browser sheet and comes back through bonamind://auth/callback
 * (NativeRuntime hands that link to finishNativeSignIn).
 *
 * This uses its own auth client. The apps' main client stays on the implicit
 * flow for the emails it sends (see authFlow); here the code flow is needed,
 * because any app can claim a custom link scheme. What travels in the link is
 * a one-time code, useless without the secret kept on this device.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseClient, supabase } from '../services/database/supabase';
import { APP_SCHEME } from './deepLinks';
import { Browser } from './nativeShim';
import { hasCompletedOnboarding } from './onboardingGate';

/** Must be listed in Supabase → Authentication → URL Configuration. */
export const NATIVE_AUTH_CALLBACK = `${APP_SCHEME}://auth/callback`;

const STORAGE_KEY = 'bonamind-native-oauth';
const VERIFIER_KEY = `${STORAGE_KEY}-code-verifier`;
const FAILED = '/auth?error=oauth';

/**
 * Only the secret is written to disk: the phone may close the app while the
 * browser is open. The session this client receives stays in memory, and is
 * handed to the main client, which stores it.
 */
const memory = new Map<string, string>();
const storage = {
  getItem: (key: string) => (key === VERIFIER_KEY ? localStorage.getItem(key) : memory.get(key) ?? null),
  setItem: (key: string, value: string) => {
    if (key === VERIFIER_KEY) localStorage.setItem(key, value);
    else memory.set(key, value);
  },
  removeItem: (key: string) => {
    if (key === VERIFIER_KEY) localStorage.removeItem(key);
    else memory.delete(key);
  },
};

let client: SupabaseClient | null = null;
function oauthClient(): SupabaseClient {
  client ??= createSupabaseClient({
    auth: {
      flowType: 'pkce',
      storageKey: STORAGE_KEY,
      storage,
      persistSession: true,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  return client;
}

export function isAuthCallback(url: string): boolean {
  try {
    const { protocol, host, pathname } = new URL(url);
    return protocol === `${APP_SCHEME}:` && host === 'auth' && pathname === '/callback';
  } catch {
    return false;
  }
}

/** Opens Google's page. Resolves once it is showing, not once signed in. */
export async function startNativeGoogleSignIn(): Promise<void> {
  const { data, error } = await oauthClient().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: NATIVE_AUTH_CALLBACK, skipBrowserRedirect: true },
  });
  if (error) throw error;
  if (!data?.url) throw new Error('Google sign-in failed');
  await Browser.open({ url: data.url });
}

let lastLink = '';

/**
 * Finishes a sign-in from its callback link.
 *
 * Returns where to go next, or null when the link should be ignored: this app
 * isn't waiting for one, or has already used it (a link that launches the app
 * arrives twice, and stays the launch link for as long as the app runs).
 */
export async function finishNativeSignIn(url: string): Promise<string | null> {
  if (url === lastLink || !localStorage.getItem(VERIFIER_KEY)) return null;
  lastLink = url;
  // Closes the sheet on iPhone. Android's closes itself when the app opens.
  void Browser.close().catch(() => undefined);

  const code = new URL(url).searchParams.get('code');
  try {
    if (!code || !supabase) return FAILED;
    const { data, error } = await oauthClient().auth.exchangeCodeForSession(code);
    if (error || !data.session) return FAILED;
    const { access_token, refresh_token } = data.session;
    const { data: signedIn, error: sessionError } = await supabase.auth.setSession({ access_token, refresh_token });
    if (sessionError) return FAILED;
    return hasCompletedOnboarding(signedIn.user?.user_metadata) ? '/dashboard' : '/onboarding';
  } catch {
    return FAILED;
  } finally {
    localStorage.removeItem(VERIFIER_KEY);
    memory.clear();
  }
}

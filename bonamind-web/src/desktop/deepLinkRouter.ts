/**
 * bonamind:// links in the Windows app (and pre-rename auramind:// ones). App links go through the same // legacy-name: ok
 * allowlist as the phone apps. The auth callback finishes PKCE sign-in: the
 * verifier never left this origin, so a forged code can't sign anyone in.
 */
import { APP_SCHEME, parseDeepLink } from '../lib/deepLinks';
import { LEGACY_SCHEME } from '../lib/legacyNames';
import { hasCompletedOnboarding } from '../lib/onboardingGate';

const isAuthCallback = (url: string) =>
  url.startsWith(`${APP_SCHEME}://auth/callback`) || url.startsWith(`${LEGACY_SCHEME}://auth/callback`);

/** What signing in with a code gives back (Supabase's exchangeCodeForSession). */
interface CodeExchange {
  data?: { user?: { user_metadata?: Record<string, unknown> } | null };
  error: unknown;
}

/**
 * The last sign-in code used. With the app already open, Windows delivers a
 * link twice (the deep-link and single-instance plugins both forward it). A
 * code works once, so the second copy would fail and undo the sign-in.
 */
let lastCode = '';

export async function routeDeepLink(
  url: string,
  deps: { navigate: (path: string) => void; exchangeCode: (code: string) => Promise<CodeExchange> },
): Promise<'navigated' | 'signed-in' | 'sign-in-failed' | 'ignored'> {
  if (isAuthCallback(url)) {
    const params = new URL(url).searchParams;
    const code = params.get('code');
    if (!code || params.get('error')) {
      deps.navigate('/auth?error=oauth');
      return 'sign-in-failed';
    }
    if (code === lastCode) return 'ignored';
    lastCode = code;
    const { data, error } = await deps.exchangeCode(code);
    if (error) {
      deps.navigate('/auth?error=oauth');
      return 'sign-in-failed';
    }
    deps.navigate(hasCompletedOnboarding(data?.user?.user_metadata) ? '/dashboard' : '/onboarding');
    return 'signed-in';
  }
  const path = parseDeepLink(url);
  if (!path) return 'ignored';
  deps.navigate(path);
  return 'navigated';
}

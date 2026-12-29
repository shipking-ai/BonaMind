/**
 * Sign in with Apple, on iPhone.
 *
 * App Store guideline 4.8 asks for it next to Google sign-in. Apple's own
 * sheet (BonaAppleSignInPlugin.swift) returns an identity token, which
 * Supabase trades for a session, so no browser or return link is involved.
 *
 * Off unless the build sets VITE_APPLE_SIGN_IN: Apple refuses the sheet in an
 * app that wasn't signed by a paid developer team, and Supabase refuses the
 * token until its Apple provider lists the app's ID.
 */
import { registerPlugin } from '@capacitor/core';
import { supabase } from '../services/database/supabase';
import { readClientEnv } from './env';
import { hasCompletedOnboarding } from './onboardingGate';
import { isIOSApp } from './platform';

interface BonaAppleSignInPlugin {
  signIn(): Promise<{ identityToken: string; nonce: string; givenName?: string; familyName?: string }>;
}

const BonaAppleSignIn = registerPlugin<BonaAppleSignInPlugin>('BonaAppleSignIn');

export function appleSignInEnabled(): boolean {
  return isIOSApp() && readClientEnv('VITE_APPLE_SIGN_IN') === 'true';
}

/** Returns where to go next, or null when the person closed Apple's sheet. */
export async function signInWithApple(): Promise<string | null> {
  if (!supabase) throw new Error('Authentication is not configured.');

  let apple;
  try {
    apple = await BonaAppleSignIn.signIn();
  } catch (error) {
    if ((error as { code?: string }).code === 'canceled') return null;
    throw error;
  }

  const { data, error } = await supabase.auth.signInWithIdToken({
    provider: 'apple',
    token: apple.identityToken,
    nonce: apple.nonce,
  });
  if (error) throw error;

  // Apple sends the name once, ever, so it is saved now or lost. Losing it
  // must not undo a sign-in that worked.
  const metadata = data.user?.user_metadata;
  const name = [apple.givenName, apple.familyName].filter(Boolean).join(' ');
  if (name && !metadata?.full_name) {
    await supabase.auth.updateUser({ data: { full_name: name } }).catch(() => undefined);
  }
  return hasCompletedOnboarding(metadata) ? '/dashboard' : '/onboarding';
}

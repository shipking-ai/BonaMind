/**
 * Permission to send study data to the AI companies, on iPhone.
 *
 * App Store guideline 5.1.2(i): say who gets personal data, third-party AI
 * included, and get explicit permission first. Every function that sends
 * something to an AI company awaits requireAiConsent() before its request, so
 * a new feature built on them is covered. The question itself is
 * components/ios/IOSAiConsent.tsx, mounted once in App.
 *
 * The answer lives on the device and is cleared on sign-out, so the next
 * account on a shared iPhone is asked again.
 */
import { getAppPreference, setAppPreference } from './appPreferences';
import { isIOSApp } from './platform';

export const AI_CONSENT_KEY = 'bonamind_aiConsent';

export type AiConsent = 'allowed' | 'declined';

export class AiConsentError extends Error {
  constructor() {
    super('This uses AI, which is off. You can allow it in Settings, under AI Features.');
    this.name = 'AiConsentError';
  }
}

interface Question {
  promise: Promise<void>;
  allow: () => void;
  refuse: () => void;
}

let question: Question | null = null;
const listeners = new Set<() => void>();

function setQuestion(next: Question | null): void {
  question = next;
  for (const listener of listeners) listener();
}

/** For the screen that asks: is someone waiting for an answer? */
export const isAskingForAiConsent = (): boolean => question !== null;

export function subscribeToAiConsent(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Resolves when AI may be used and rejects with AiConsentError when it may
 * not. After a "no" it asks again, because the person has just tried to use an
 * AI feature; pass `askAgain: false` for things that happen by themselves.
 */
export async function requireAiConsent({ askAgain = true }: { askAgain?: boolean } = {}): Promise<void> {
  if (!isIOSApp()) return;
  const answer = getAppPreference<AiConsent | null>(AI_CONSENT_KEY, null);
  if (answer === 'allowed') return;
  if (answer === 'declined' && !askAgain) throw new AiConsentError();

  if (!question) {
    let allow = () => {};
    let refuse = () => {};
    const promise = new Promise<void>((resolve, reject) => {
      allow = resolve;
      refuse = () => reject(new AiConsentError());
    });
    setQuestion({ promise, allow, refuse });
  }
  return question!.promise;
}

/** Saves an answer, from the question or from Settings. */
export function recordAiConsent(allowed: boolean): void {
  setAppPreference<AiConsent>(AI_CONSENT_KEY, allowed ? 'allowed' : 'declined');
  const waiting = question;
  setQuestion(null);
  if (allowed) waiting?.allow();
  else waiting?.refuse();
}

/** Forgets the answer when the account signs out. */
export function clearAiConsent(): void {
  try {
    window.localStorage.removeItem(AI_CONSENT_KEY);
  } catch {
    /* storage is blocked, so there was no answer to forget */
  }
  const waiting = question;
  setQuestion(null);
  waiting?.refuse();
}

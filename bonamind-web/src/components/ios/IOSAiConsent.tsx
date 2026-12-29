/**
 * Asks before study data goes to an AI company, the first time an AI feature
 * is used in the iPhone app. See lib/aiConsent.ts. The companies listed here
 * must match the privacy policy.
 */
import React, { useSyncExternalStore } from 'react';
import { isAskingForAiConsent, recordAiConsent, subscribeToAiConsent } from '../../lib/aiConsent';
import { isIOSApp } from '../../lib/platform';
import { IOSSheet } from './IOSPrimitives';

export default function IOSAiConsent() {
  const asking = useSyncExternalStore(subscribeToAiConsent, isAskingForAiConsent);
  if (!isIOSApp()) return null;

  return (
    <IOSSheet open={asking} title="Allow AI Features?" closeLabel="Not Now" onClose={() => recordAiConsent(false)}>
      <div className="ios-consent">
        <p>
          Prof. Linnea, card and quiz making, turning recordings into text, and AI voices are run by other companies. To
          use them, BonaMind sends those companies:
        </p>
        <ul>
          <li>What you type to Prof. Linnea, and the text of files and links you make cards from</li>
          <li>Recordings you ask BonaMind to turn into text</li>
          <li>The cards you’re studying, and how well you know them</li>
        </ul>
        <p>
          It goes to <strong>Groq</strong>, or if Groq is unavailable to <strong>Cerebras</strong>,{' '}
          <strong>Google Gemini</strong>, <strong>OpenRouter</strong> or <strong>Puter</strong>. They may keep it for a
          while or use it to improve their services, so leave out anything private.
        </p>
        <p>
          You can still study your cards without AI, and change this in Settings.{' '}
          <a href="https://bonamind.app/privacy" target="_blank" rel="noreferrer">
            Privacy Policy
          </a>
        </p>
        <button type="button" className="ios-button-filled" onClick={() => recordAiConsent(true)}>
          Allow
        </button>
      </div>
    </IOSSheet>
  );
}

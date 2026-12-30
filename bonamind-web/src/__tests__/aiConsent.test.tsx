/**
 * On iPhone nothing goes to an AI company until the person allows it (App
 * Store guideline 5.1.2(i)). Each test drives the real function that sends the
 * request and checks whether a request left the app.
 */
import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ ios: true }));

vi.mock('../lib/platform', async (original) => ({
  ...(await original<object>()),
  isIOSApp: () => state.ios,
}));
vi.mock('../services/database/supabase', () => {
  const client = { auth: { getSession: async () => ({ data: { session: { access_token: 'token' } } }) } };
  return { supabase: client, requireSupabase: () => client };
});

import IOSAiConsent from '../components/ios/IOSAiConsent';
import { AI_CONSENT_KEY, AiConsentError, clearAiConsent, recordAiConsent, requireAiConsent } from '../lib/aiConsent';
import { groqChat, groqChatStream, groqTranscribe } from '../services/api/groqClient';
import { bonaAiClient } from '../services/api/bonaAiService';
import { puterChat } from '../services/api/puterProvider';
import { playAiVoice, resetAiVoiceState } from '../services/voice/aiVoice';

const fetchMock = vi.fn();
const messages = [{ role: 'user' as const, content: 'Why is the sky blue?' }];
const drain = async (stream: AsyncGenerator<string>) => {
  for await (const _ of stream) void _;
};

/** Every function that sends something to an AI company. */
const SENDERS: [string, () => Promise<unknown>][] = [
  ['groqChat', () => groqChat({ messages })],
  ['groqChatStream', () => drain(groqChatStream({ messages }))],
  ['groqTranscribe', () => groqTranscribe(new Blob(['x']))],
  ['chatCompletion', () => bonaAiClient.chatCompletion({ messages }, false)],
  ['streamChatCompletion', () => drain(bonaAiClient.streamChatCompletion({ messages }))],
  ['playAiVoice', () => playAiVoice('Hello.', 'ai:hannah', { isCurrent: () => true })],
];

beforeEach(() => {
  state.ios = true;
  localStorage.clear();
  clearAiConsent();
  resetAiVoiceState();
  fetchMock.mockReset().mockResolvedValue(new Response('{}', { status: 400 }));
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('before the person answers', () => {
  it.each(SENDERS)('%s waits, and sends nothing when they say no', async (_name, send) => {
    render(<IOSAiConsent />);
    const result = send().catch((e: unknown) => e);
    fireEvent.click(await screen.findByRole('button', { name: /not now/i }));
    expect(await result).toBeInstanceOf(AiConsentError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(SENDERS)('%s sends once they allow it', async (_name, send) => {
    render(<IOSAiConsent />);
    const result = send().catch(() => undefined);
    await screen.findByRole('dialog');
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /^allow$/i }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await result;
  });

  it('Puter, which the app contacts directly, waits too', async () => {
    vi.stubEnv('VITE_USE_PUTER', 'true');
    render(<IOSAiConsent />);
    const result = puterChat({ prompt: 'hi' }).catch((e: unknown) => e);
    fireEvent.click(await screen.findByRole('button', { name: /not now/i }));
    expect(await result).toBeInstanceOf(AiConsentError);
    expect(document.querySelector('script[src*="puter"]')).toBeNull();
  });

  it('asks once for several requests at the same time', async () => {
    render(<IOSAiConsent />);
    const both = Promise.all([requireAiConsent(), requireAiConsent()]);
    expect(await screen.findAllByRole('dialog')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /^allow$/i }));
    await both;
  });
});

describe('the screen', () => {
  it('names what is sent, every company, and that they may keep it', async () => {
    render(<IOSAiConsent />);
    requireAiConsent().catch(() => undefined);
    const text = (await screen.findByRole('dialog')).textContent ?? '';
    for (const company of ['Groq', 'Cerebras', 'Google Gemini', 'OpenRouter', 'Puter']) expect(text).toContain(company);
    expect(text).toMatch(/type/i);
    expect(text).toMatch(/record/i);
    expect(text).toMatch(/cards/i);
    expect(text).toMatch(/keep|improve/i);
    expect(screen.getByRole('link', { name: /privacy policy/i }).getAttribute('href')).toBe('https://bonamind.app/privacy');
  });
});

describe('after an answer', () => {
  it("remembers a yes and doesn't ask again", async () => {
    recordAiConsent(true);
    render(<IOSAiConsent />);
    await requireAiConsent();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('asks again after a no when they try an AI feature, but not to read a card aloud', async () => {
    recordAiConsent(false);
    render(<IOSAiConsent />);
    await expect(playAiVoice('Hello.', 'ai:hannah', { isCurrent: () => true })).rejects.toBeInstanceOf(AiConsentError);
    expect(screen.queryByRole('dialog')).toBeNull();
    const asked = requireAiConsent();
    fireEvent.click(await screen.findByRole('button', { name: /^allow$/i }));
    await asked;
  });

  it('forgets the answer on sign-out, and a waiting request is refused', async () => {
    recordAiConsent(true);
    act(() => clearAiConsent());
    expect(localStorage.getItem(AI_CONSENT_KEY)).toBeNull();
    render(<IOSAiConsent />);
    const waiting = requireAiConsent().catch((e: unknown) => e);
    await screen.findByRole('dialog');
    act(() => clearAiConsent());
    expect(await waiting).toBeInstanceOf(AiConsentError);
  });
});

it('changes nothing outside the iPhone app', async () => {
  state.ios = false;
  const { container } = render(<IOSAiConsent />);
  await groqChat({ messages }).catch(() => undefined);
  expect(fetchMock).toHaveBeenCalled();
  expect(container.textContent).toBe('');
});

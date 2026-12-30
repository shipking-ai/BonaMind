import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// The chat's microphone button. A recogniser hands over its final words after
// it is told to stop (an iPhone can take a second or two), and an iPhone also
// stops by itself when the speaker pauses. Both used to lose the words.

const h = vi.hoisted(() => ({
  native: true,
  micStart: vi.fn(() => Promise.resolve()),
  micStop: vi.fn(),
  made: [] as Array<Record<string, any>>,
}));

vi.mock('../hooks/useMicVolume', () => ({
  useMicVolume: () => ({ level: 0.2, isActive: false, error: null, start: h.micStart, stop: h.micStop }),
}));

vi.mock('../services/voice/speechEngine', async (original) => ({
  ...(await original<typeof import('../services/voice/speechEngine')>()),
  getSpeechCapabilities: () => ({ tts: true, stt: true }),
  usesNativeRecognition: () => h.native,
  createRecognition: () => {
    const rec: Record<string, any> = { start: vi.fn(), stop: vi.fn(), abort: vi.fn(), onlevel: null };
    h.made.push(rec);
    return rec;
  },
}));

import { useChatDictation } from '../hooks/useChatDictation';

const heard = (text: string, isFinal: boolean) => ({
  resultIndex: 0,
  results: [Object.assign([{ transcript: text, confidence: 1 }], { isFinal })],
});

function setup() {
  const onText = vi.fn();
  const { result } = renderHook(() => useChatDictation(onText));
  return { onText, result };
}

describe('useChatDictation', () => {
  beforeEach(() => {
    h.native = true;
    h.made.length = 0;
    h.micStart.mockClear();
    h.micStop.mockClear();
  });

  it('keeps words that arrive after the button is tapped to stop', () => {
    const { onText, result } = setup();
    act(() => result.current.toggle());
    const rec = h.made[0];
    act(() => rec.onstart());
    act(() => rec.onresult(heard('what is a', false)));
    act(() => result.current.toggle());
    expect(rec.stop).toHaveBeenCalled();
    expect(result.current.listening).toBe(false);

    act(() => rec.onresult(heard('what is a neuron', true)));
    act(() => rec.onend());
    expect(onText).toHaveBeenCalledTimes(1);
    expect(onText).toHaveBeenCalledWith('what is a neuron');
  });

  it('keeps the words when the phone stops listening by itself', () => {
    const { onText, result } = setup();
    act(() => result.current.toggle());
    const rec = h.made[0];
    act(() => rec.onresult(heard('explain mitosis', true)));
    act(() => rec.onend());
    expect(onText).toHaveBeenCalledWith('explain mitosis');
    expect(result.current.listening).toBe(false);
  });

  it('falls back to the live words if no final version ever comes', () => {
    const { onText, result } = setup();
    act(() => result.current.toggle());
    const rec = h.made[0];
    act(() => rec.onresult(heard('half a sentence', false)));
    act(() => rec.onend());
    expect(onText).toHaveBeenCalledWith('half a sentence');
  });

  it('does not let a finished recording disturb the one after it', () => {
    const { onText, result } = setup();
    act(() => result.current.toggle());
    act(() => result.current.toggle());
    act(() => result.current.toggle());
    const [first, second] = h.made;
    act(() => first.onresult(heard('first', true)));
    act(() => first.onend());
    expect(result.current.listening).toBe(true);
    act(() => second.onresult(heard('second', true)));
    act(() => second.onend());
    expect(onText.mock.calls).toEqual([['first'], ['second']]);
  });

  it('leaves the microphone to the phone in the apps, and uses its loudness', () => {
    const { result } = setup();
    act(() => result.current.toggle());
    expect(h.micStart).not.toHaveBeenCalled();
    act(() => h.made[0].onlevel(0.7));
    expect(result.current.level).toBe(0.7);
  });

  it('still measures loudness itself in a browser', () => {
    h.native = false;
    const { result } = setup();
    act(() => result.current.toggle());
    expect(h.micStart).toHaveBeenCalledTimes(1);
    act(() => h.made[0].onend());
    expect(h.micStop).toHaveBeenCalled();
  });

  it('reports a blocked microphone, but not a recording that was cancelled', () => {
    const { onText, result } = setup();
    act(() => result.current.toggle());
    act(() => h.made[0].onerror({ error: 'not-allowed' }));
    act(() => h.made[0].onend());
    expect(result.current.error).toMatch(/microphone/i);
    expect(onText).not.toHaveBeenCalled();

    act(() => result.current.toggle());
    expect(result.current.error).toBeNull();
    act(() => h.made[1].onerror({ error: 'aborted' }));
    act(() => h.made[1].onend());
    expect(result.current.error).toBeNull();
  });
});

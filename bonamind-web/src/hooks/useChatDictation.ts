import { useCallback, useRef } from 'react';
import { usesNativeRecognition } from '../services/voice/speechEngine';
import { useMicVolume } from './useMicVolume';
import useSpeechRecognition from './useSpeechRecognition';

/**
 * The chat's microphone button: tap to dictate, tap again to stop.
 *
 * `onText` gets the words once the recogniser has finished, not when the
 * button is tapped. The final words arrive after it is told to stop, and a
 * phone also stops by itself when the speaker pauses.
 *
 * In a browser a second microphone stream measures loudness for the avatar.
 * The apps' recogniser reports loudness itself, and opening the microphone
 * twice there competes with it.
 */
export function useChatDictation(onText: (text: string) => void) {
  const mic = useMicVolume();
  const speech = useSpeechRecognition();
  const native = usesNativeRecognition();
  const onTextRef = useRef(onText);
  onTextRef.current = onText;

  const { start: startMic, stop: stopMic } = mic;
  const { startListening, stopListening, isListening } = speech;

  const toggle = useCallback(() => {
    if (isListening) {
      stopListening();
      stopMic();
      return;
    }
    const started = startListening((text) => {
      stopMic();
      const spoken = text.trim();
      if (spoken) onTextRef.current(spoken);
    });
    if (started && !native) void startMic();
  }, [isListening, startListening, stopListening, startMic, stopMic, native]);

  return {
    ...speech,
    toggle,
    listening: isListening,
    level: native ? speech.level : mic.level,
    error: speech.error || (native ? null : mic.error),
  };
}

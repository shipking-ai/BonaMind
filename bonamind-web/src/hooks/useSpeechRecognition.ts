import { useState, useEffect, useCallback, useRef } from 'react';
import {
  createRecognition,
  describeSpeechError,
  getSpeechCapabilities,
  UNSUPPORTED_STT_ERROR,
  type SpeechError,
  type SpeechRecognitionEventLike,
  type SpeechRecognitionLike,
} from '../services/voice/speechEngine';
import type { NativeRecognition } from '../services/voice/nativeRecognition';

interface SpeechRecognitionOptions {
  continuous?: boolean;
  interimResults?: boolean;
  lang?: string;
}

interface SpeechRecognitionState {
  isListening: boolean;
  transcript: string;
  interimTranscript: string;
  isSupported: boolean;
  /** Friendly, user-actionable message or the raw browser code. */
  error: string | null;
  /** Loudness 0..1 while listening, reported by the apps' recogniser only. */
  level: number;
}

const useSpeechRecognition = (options: SpeechRecognitionOptions = {}) => {
  const { continuous = false, interimResults = true, lang = 'en-US' } = options;
  const [state, setState] = useState<SpeechRecognitionState>({
    isListening: false,
    transcript: '',
    interimTranscript: '',
    isSupported: false,
    error: null,
    level: 0,
  });
  // The newest recording, until it ends. An earlier one may still be handing
  // over its last words, so only the newest may change what is on screen.
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mountedRef = useRef(true);

  const supported = typeof window !== 'undefined' && getSpeechCapabilities().stt;

  useEffect(() => {
    setState(s => ({ ...s, isSupported: supported }));
  }, [supported]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const active = recognitionRef.current;
      recognitionRef.current = null;
      if (active) {
        try {
          active.stop();
        } catch { /* already stopped */ }
      }
    };
  }, []);

  /**
   * Starts a recording; returns false when that isn't possible. `onFinished`
   * gets everything heard once the recogniser is done, whoever stopped it.
   */
  const startListening = useCallback((onFinished?: (text: string) => void): boolean => {
    if (!supported) {
      setState(s => ({ ...s, isSupported: false, error: UNSUPPORTED_STT_ERROR.message }));
      return false;
    }

    const recognition = createRecognition({ lang, continuous, interimResults });
    if (!recognition) {
      setState(s => ({ ...s, isSupported: false, error: UNSUPPORTED_STT_ERROR.message }));
      return false;
    }

    recognitionRef.current = recognition;
    const isNewest = () => mountedRef.current && recognitionRef.current === recognition;
    let finalText = '';
    let interimText = '';
    setState(s => ({ ...s, isListening: true, transcript: '', interimTranscript: '', error: null, level: 0 }));

    recognition.onstart = () => {
      if (isNewest()) setState(s => ({ ...s, isListening: true, error: null }));
    };

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      interimText = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalText += result[0].transcript;
        } else {
          interimText += result[0].transcript;
        }
      }
      const transcript = finalText;
      const interimTranscript = interimText;
      if (isNewest()) setState(prev => ({ ...prev, transcript, interimTranscript }));
    };

    if ('onlevel' in recognition) {
      (recognition as NativeRecognition).onlevel = (level) => {
        if (isNewest()) setState(prev => ({ ...prev, level }));
      };
    }

    recognition.onerror = (event: { error: string; message?: string }) => {
      if (!isNewest()) return;
      const err: SpeechError = describeSpeechError(event.error);
      // "aborted" is how leaving the app or being replaced is reported.
      const error = err.code === 'aborted' ? null : err.message;
      setState(prev => ({ ...prev, error, isListening: false }));
    };

    recognition.onend = () => {
      if (!mountedRef.current) return;
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
        setState(prev => ({ ...prev, isListening: false, interimTranscript: '', level: 0 }));
      }
      onFinished?.(finalText || interimText);
    };

    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setState(prev => ({ ...prev, isListening: false }));
      return false;
    }
    return true;
  }, [supported, lang, continuous, interimResults]);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch { /* already stopped */ }
    setState(prev => ({ ...prev, isListening: false }));
  }, []);

  const resetTranscript = useCallback(() => {
    setState(prev => ({ ...prev, transcript: '', interimTranscript: '' }));
  }, []);

  return {
    ...state,
    startListening,
    stopListening,
    resetTranscript,
  };
};

export default useSpeechRecognition;
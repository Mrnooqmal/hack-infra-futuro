import { useCallback, useEffect, useRef, useState } from 'react';
import { SPEECH_LANG } from '../constants/caseFile';

type RecognitionResultEvent = { results: ArrayLike<ArrayLike<{ transcript: string }>> };

type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: RecognitionResultEvent) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type RecognitionConstructor = new () => Recognition;

const getRecognition = (): RecognitionConstructor | null => {
  const scope = window as unknown as Record<string, RecognitionConstructor | undefined>;
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
};

const joinTranscript = (event: RecognitionResultEvent) =>
  Array.from(event.results)
    .map((result) => result[0]?.transcript ?? '')
    .join(' ')
    .trim();

export const useSpeechInput = (onTranscript: (text: string) => void) => {
  const [listening, setListening] = useState(false);
  const [failed, setFailed] = useState(false);
  const recognitionRef = useRef<Recognition | null>(null);
  const supported = getRecognition() !== null;

  useEffect(() => () => recognitionRef.current?.stop(), []);

  const start = useCallback(() => {
    const Constructor = getRecognition();
    if (!Constructor) return;
    const recognition = new Constructor();
    recognition.lang = SPEECH_LANG;
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onresult = (event) => onTranscript(joinTranscript(event));
    recognition.onerror = () => setFailed(true);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setFailed(false);
    setListening(true);
    recognition.start();
  }, [onTranscript]);

  const stop = useCallback(() => recognitionRef.current?.stop(), []);

  return { supported, listening, failed, start, stop };
};

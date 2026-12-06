'use client';

import { useTranslations } from 'use-intl';
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

import type { ActiveSpeech } from '@/app/models/active-speech';

import { adjustRange, insertVoiceText, removeRanges, type TextRange } from '../../voice-draft';
import { applyVoiceEvent, pendingVoiceText, type VoiceItem, type VoiceServerEvent } from '../../voice-events';
import { createRealtimeVoice, startVoiceRecording, transcribeVoice, type VoiceRecording } from './voice-transport';

export type VoiceState = 'idle' | 'permission' | 'recording' | 'finishing';
export type VoiceStopMode = 'draft' | 'send';

type Session = {
  connectionId: string;
  finishing: boolean;
  mode?: VoiceStopMode;
  awaitingTranscript?: boolean;
  transcript: string[];
  controller: AbortController;
  ready?: Promise<void>;
  realtime?: ReturnType<typeof createRealtimeVoice>;
  releaseInput?: () => void;
  recording?: VoiceRecording;
  clock?: ReturnType<typeof setInterval>;
  timeout?: ReturnType<typeof setTimeout>;
};

function dispose(session: Session) {
  clearInterval(session.clock);
  clearTimeout(session.timeout);
  session.controller.abort();
  session.recording?.cancel();
  session.releaseInput?.();
  session.realtime?.close();
}

export function useVoiceInput({ text, onTextChange, textarea, onComplete, measureLevel = false }: {
  text: string;
  onTextChange: (next: string) => void;
  textarea?: RefObject<HTMLTextAreaElement | null>;
  measureLevel?: boolean;
  onComplete?: (transcript: string, fullText: string, mode: VoiceStopMode) => void;
}) {
  const t = useTranslations();
  const [state, setState] = useState<VoiceState>('idle');
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const levelRef = useRef(0);
  const textRef = useRef(text);
  const completion = useRef(onComplete);
  useLayoutEffect(() => { completion.current = onComplete; }, [onComplete]);
  const anchorRef = useRef<TextRange>({ start: text.length, end: text.length });
  const insertedRef = useRef<TextRange[]>([]);
  const sessionRef = useRef<Session | null>(null);
  const itemsRef = useRef<Map<string, VoiceItem>>(new Map());

  useLayoutEffect(() => {
    if (textRef.current === text) return;
    const previous = textRef.current;
    textRef.current = text;
    anchorRef.current = adjustRange(anchorRef.current, previous, text);
    insertedRef.current = insertedRef.current.map(range => adjustRange(range, previous, text));
  }, [text]);

  useEffect(() => () => {
    if (sessionRef.current) dispose(sessionRef.current);
    sessionRef.current = null;
  }, []);

  function commit(session: Session, chunk: string) {
    const content = chunk.trim();
    if (!content) return;
    session.transcript.push(content);
    const node = textarea?.current;
    const caret = node && document.activeElement === node ? node.selectionStart : null;
    const result = insertVoiceText(textRef.current, anchorRef.current, content);
    const insertedLength = result.inserted.end - result.inserted.start;
    anchorRef.current = result.range;
    insertedRef.current = [...insertedRef.current, result.inserted];
    textRef.current = result.text;
    onTextChange(result.text);
    if (caret !== null) {
      const position = caret <= result.inserted.start ? caret
        : caret >= result.inserted.end ? caret + insertedLength : result.inserted.end;
      requestAnimationFrame(() => {
        const current = textarea?.current;
        if (current && document.activeElement === current) current.setSelectionRange(position, position);
      });
    }
  }

  function finish(session: Session, complete = false) {
    if (sessionRef.current !== session) return false;
    sessionRef.current = null;
    dispose(session);
    insertedRef.current = [];
    itemsRef.current.clear();
    setState('idle');
    setConnecting(false);
    setPending('');
    setElapsed(0);
    const transcript = session.transcript.join(' ').trim();
    if (complete && (transcript || session.mode === 'send')) completion.current?.(transcript, textRef.current, session.mode ?? 'draft');
    return true;
  }

  function fail(session: Session, message: string) {
    if (finish(session)) setError(message);
  }

  function handleEvent(session: Session, event: VoiceServerEvent) {
    const result = applyVoiceEvent(itemsRef.current, event, t);
    if (result.error) {
      fail(session, result.error);
      return;
    }
    if (result.completed !== null) {
      commit(session, result.completed);
      setPending(pendingVoiceText(itemsRef.current));
      if (session.awaitingTranscript) finish(session, true);
    } else if (event.type === 'conversation.item.input_audio_transcription.delta') {
      setPending(pendingVoiceText(itemsRef.current));
    }
  }

  async function start(active: ActiveSpeech) {
    if (sessionRef.current) return;
    setError('');
    setPending('');
    setElapsed(0);
    levelRef.current = 0;
    const node = textarea?.current;
    const end = textRef.current.length;
    anchorRef.current = node ? { start: node.selectionStart, end: node.selectionEnd } : { start: end, end };
    insertedRef.current = [];
    const session: Session = {
      connectionId: active.id, finishing: false, transcript: [], controller: new AbortController(),
    };
    const { signal } = session.controller;
    sessionRef.current = session;
    setState('permission');
    setConnecting(active.protocol === 'realtime');
    if (active.protocol === 'realtime') {
      session.realtime = createRealtimeVoice(active.id, signal, t, {
        onReady: () => setConnecting(false),
        onEvent: event => handleEvent(session, event),
        onError: message => fail(session, message),
      });
    }
    try {
      const recording = startVoiceRecording(active, signal, t, {
        onRelease: release => { session.releaseInput = release; },
        onRecording: capture => {
          session.recording = capture;
          setState('recording');
          const started = Date.now();
          session.clock = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 250);
        },
        onLevel: measureLevel ? level => { levelRef.current = level; } : undefined,
        onAudio: audio => session.realtime!.append(audio),
        onLimit: () => { void stop(); },
      });
      session.ready = session.realtime?.connect();
      await Promise.all([recording, session.ready]);
    } catch (error) {
      fail(session, (error as Error).message);
    }
  }

  async function stop(mode: VoiceStopMode = 'draft') {
    const session = sessionRef.current;
    if (!session?.recording || session.finishing) return;
    const { signal } = session.controller;
    session.finishing = true;
    session.mode = mode;
    setState('finishing');
    clearInterval(session.clock);
    try {
      const recording = await session.recording.stop();
      signal.throwIfAborted();
      session.recording = undefined;
      session.releaseInput!();
      session.releaseInput = undefined;
      if (recording.kind === 'realtime') {
        await session.ready;
        signal.throwIfAborted();
        session.awaitingTranscript = true;
        session.realtime!.commit();
        session.timeout = setTimeout(() => fail(session, t('errors.transcriptionTimeout')), 20000);
      } else {
        const result = await transcribeVoice(session.connectionId, recording, signal);
        signal.throwIfAborted();
        commit(session, result.text);
        finish(session, true);
      }
    } catch (error) {
      fail(session, (error as Error).message);
    }
  }

  function cancel() {
    const session = sessionRef.current;
    if (!session) return;
    const next = removeRanges(textRef.current, insertedRef.current);
    finish(session);
    if (next !== textRef.current) { textRef.current = next; onTextChange(next); }
    setError('');
  }

  return { state, connecting, error, clearError: () => setError(''), pending, elapsed, levelRef, start, stop, cancel };
}

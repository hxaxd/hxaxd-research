'use client';

import { useTranslations } from 'use-intl';
import { useEffect, useRef, useState, type RefObject } from 'react';

import type { ActiveSpeech } from '@/app/models/active-speech';
import type { SpeechRealtimeSession } from '@/app/speech/schema';
import { requestJson } from '@/shared/http/request-json';

import { adjustRange, insertVoiceText, removeRanges, type TextRange } from '../voice-draft';
import { applyVoiceEvent, pendingVoiceText, type VoiceItem, type VoiceServerEvent } from '../voice-events';
import { monoPcmWav, pcmBytesPerSample, pcmSampleRate } from '@/app/speech/wav';
import { recordPcm } from './voice-recorder';

export type VoiceState = 'idle' | 'permission' | 'recording' | 'finishing';


type RecordingResult = { kind: 'realtime' } | { kind: 'file'; audio: Blob; filename: string };
type Recording = { stop: () => Promise<RecordingResult>; cancel: () => void };

type Session = {
  active: ActiveSpeech;
  finishing: boolean;
  awaitingTranscript?: boolean;
  transcript: string[];
  controller: AbortController;
  ready?: Promise<void>;
  connection?: { socket: WebSocket; ready: boolean };
  releaseInput?: () => void;
  recording?: Recording & { releaseInput: () => void };
  audio: ArrayBuffer[];
  sentSamples: number;
  clock?: ReturnType<typeof setInterval>;
  timeout?: ReturnType<typeof setTimeout>;
};

function microphoneError(error: unknown, t: ReturnType<typeof useTranslations>) {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return t('errors.microphonePermission');
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return t('errors.microphoneMissing');
  if (name === 'NotReadableError' || name === 'AbortError') return t('errors.microphoneBusy');
  return t('errors.microphoneOpen');
}

async function openMicrophone(t: ReturnType<typeof useTranslations>) {
  if (!window.isSecureContext) throw new Error(t('errors.secureContext'));
  if (!navigator.mediaDevices?.getUserMedia) throw new Error(t('errors.microphoneUnsupported'));
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
  } catch (error) {
    throw new Error(microphoneError(error, t));
  }
}

function dispose(session: Session) {
  clearInterval(session.clock);
  clearTimeout(session.timeout);
  session.controller.abort();
  session.recording?.cancel();
  session.recording?.releaseInput();
  session.releaseInput?.();
  session.connection?.socket.close();
}

function encodeAudio(audio: ArrayBuffer) {
  const bytes = new Uint8Array(audio);
  const chunkSize = 3 * 4096; // Only the last chunk may add Base64 padding.
  let encoded = '';
  for (let start = 0; start < bytes.length; start += chunkSize) {
    let chunk = '';
    for (const byte of bytes.subarray(start, start + chunkSize)) chunk += String.fromCharCode(byte);
    encoded += btoa(chunk);
  }
  return encoded;
}

function readySocket(session: Session) {
  const connection = session.connection;
  if (connection?.ready && connection.socket.readyState === WebSocket.OPEN) return connection.socket;
}

export function useVoiceInput({ text, onTextChange, textarea, onComplete }: {
  text: string;
  onTextChange: (next: string) => void;
  textarea?: RefObject<HTMLTextAreaElement | null>;
  onComplete?: (finalText: string) => void;
}) {
  const t = useTranslations();
  const [state, setState] = useState<VoiceState>('idle');
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const textRef = useRef(text);
  const completion = useRef(onComplete);
  useEffect(() => { completion.current = onComplete; }, [onComplete]);
  const anchorRef = useRef<TextRange>({ start: text.length, end: text.length });
  const insertedRef = useRef<TextRange[]>([]);
  const sessionRef = useRef<Session | null>(null);
  const itemsRef = useRef<Map<string, VoiceItem>>(new Map());

  useEffect(() => {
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
        if (!current || document.activeElement !== current) return;
        current.setSelectionRange(position, position);
      });
    }
  }

  function finish(session: Session, complete = false) {
    if (sessionRef.current !== session) return;
    sessionRef.current = null;
    dispose(session);
    insertedRef.current = [];
    itemsRef.current.clear();
    setState('idle');
    setConnecting(false);
    setPending('');
    setElapsed(0);
    const transcript = session.transcript.join(' ').trim();
    if (complete && transcript) completion.current?.(transcript);
  }

  function fail(session: Session, message: string) {
    if (sessionRef.current !== session) return;
    finish(session);
    setError(message);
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

  function flushAudio(session: Session, socket: WebSocket) {
    for (const audio of session.audio) {
      socket.send(JSON.stringify({
        type: 'input_audio_buffer.append',
        audio: encodeAudio(audio),
      }));
      session.sentSamples += audio.byteLength / pcmBytesPerSample;
    }
    session.audio = [];
  }

  async function connectRealtime(session: Session) {
    const { signal } = session.controller;
    const result = await requestJson<SpeechRealtimeSession>('/api/speech/realtime', {
      method: 'POST', signal, body: JSON.stringify({ connectionId: session.active.id }),
    });
    signal.throwIfAborted();
    const socket = new WebSocket(result.url, ['realtime', `openai-insecure-api-key.${result.key}`]);
    const connection = { socket, ready: false };
    session.connection = connection;
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => settled(new Error(t('errors.speechConnectTimeout'))), result.timeoutMs);
      function settled(error?: Error) {
        clearTimeout(timer);
        signal.removeEventListener('abort', aborted);
        if (error) reject(error);
        else resolve();
      }
      function aborted() { settled(new DOMException(t('common.cancelled'), 'AbortError')); }
      signal.addEventListener('abort', aborted, { once: true });
      socket.onopen = () => socket.send(JSON.stringify({ type: 'session.update', session: result.session }));
      socket.onerror = () => {
        const message = t('errors.speechNetwork');
        settled(new Error(message));
        if (connection.ready) fail(session, message);
      };
      socket.onclose = () => {
        if (signal.aborted) return;
        const message = t('errors.speechClosed');
        settled(new Error(message));
        if (connection.ready) fail(session, message);
      };
      socket.onmessage = event => {
        if (signal.aborted) return;
        try {
          const message = JSON.parse(event.data);
          if (message.type === 'session.updated') {
            connection.ready = true;
            setConnecting(false);
            flushAudio(session, socket);
            settled();
          } else handleEvent(session, message);
        } catch {
          fail(session, t('errors.speechEvent'));
        }
      };
    });
  }

  async function startRecording(session: Session) {
    const { active } = session;
    const { signal } = session.controller;
    const wav = active.protocol === 'file' && active.audioFormat === 'wav';
    let context: AudioContext | undefined;
    const maxBytes = wav ? active.maxSeconds * pcmSampleRate * pcmBytesPerSample : 0;
    if (active.protocol === 'realtime' || wav) {
      if (typeof AudioWorkletNode === 'undefined') throw new Error(t('errors.recordingUnsupported'));
      // Some browsers require a tap to start audio.
      context = new AudioContext();
      const audioContext = context;
      session.releaseInput = () => { void audioContext.close(); };
    }
    const stream = await openMicrophone(t);
    const stopTracks = () => stream.getTracks().forEach(track => track.stop());
    if (signal.aborted) { stopTracks(); return; }
    const closeContext = session.releaseInput;
    const releaseInput = () => { stopTracks(); closeContext?.(); };
    session.releaseInput = releaseInput;
    let recording: Recording;
    if (context) {
      const chunks: ArrayBuffer[] = [];
      let recordedBytes = 0;
      const recorder = await recordPcm(context, stream, audio => {
        if (signal.aborted) return;
        if (wav) {
          const remaining = maxBytes - recordedBytes;
          if (remaining <= 0) return;
          const chunk = audio.byteLength <= remaining ? audio : audio.slice(0, remaining);
          chunks.push(chunk);
          recordedBytes += chunk.byteLength;
          if (recordedBytes === maxBytes) void stop();
          return;
        }
        session.audio.push(audio);
        const socket = readySocket(session);
        if (socket) flushAudio(session, socket);
      });
      if (signal.aborted) { recorder.cancel(); return; }
      recording = {
        cancel: recorder.cancel,
        async stop() {
          await recorder.stop();
          if (!wav) return { kind: 'realtime' };
          if (!recordedBytes) throw new Error(t('errors.recordingEmpty'));
          return { kind: 'file', audio: monoPcmWav(chunks, pcmSampleRate), filename: 'recording.wav' };
        },
      };
    } else {
      if (typeof MediaRecorder === 'undefined') throw new Error(t('errors.recordingUnsupported'));
      const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(value => MediaRecorder.isTypeSupported(value));
      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.start(500);
      recording = {
        cancel() {
          recorder.ondataavailable = null;
          if (recorder.state !== 'inactive') recorder.stop();
        },
        async stop() {
          const stopped = new Promise<void>(resolve => recorder.addEventListener('stop', () => resolve(), { once: true }));
          recorder.stop();
          await stopped;
          if (!chunks.length) throw new Error(t('errors.recordingEmpty'));
          const audio = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          return { kind: 'file', audio, filename: audio.type.includes('mp4') ? 'recording.mp4' : 'recording.webm' };
        },
      };
    }
    session.recording = { ...recording, releaseInput };
    session.releaseInput = undefined;
    setState('recording');
    const started = Date.now();
    session.clock = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 250);
  }

  async function start(active: ActiveSpeech) {
    if (sessionRef.current) return;
    setError('');
    setPending('');
    setElapsed(0);
    const node = textarea?.current;
    const end = textRef.current.length;
    anchorRef.current = { start: node?.selectionStart ?? end, end: node?.selectionEnd ?? end };
    insertedRef.current = [];
    const session: Session = {
      active, finishing: false, transcript: [],
      controller: new AbortController(), audio: [], sentSamples: 0,
    };
    sessionRef.current = session;
    setState('permission');
    setConnecting(active.protocol === 'realtime');
    try {
      session.ready = Promise.all([
        startRecording(session),
        active.protocol === 'realtime' ? connectRealtime(session) : Promise.resolve(),
      ]).then(() => {});
      await session.ready;
    } catch (error) {
      fail(session, (error as Error).message);
    }
  }

  async function stop() {
    const session = sessionRef.current;
    if (!session?.recording || session.finishing) return;
    const capture = session.recording;
    const { signal } = session.controller;
    session.finishing = true;
    setState('finishing');
    clearInterval(session.clock);
    try {
      const recording = await capture.stop();
      signal.throwIfAborted();
      session.recording = undefined;
      capture.releaseInput();
      if (recording.kind === 'realtime') {
        await session.ready;
        signal.throwIfAborted();
        const socket = readySocket(session);
        if (!socket) throw new Error(t('errors.speechClosed'));
        flushAudio(session, socket);
        if (!session.sentSamples) throw new Error(t('errors.recordingEmpty'));
        session.awaitingTranscript = true;
        socket.send(JSON.stringify({ type: 'input_audio_buffer.commit' }));
        session.timeout = setTimeout(() => fail(session, t('errors.transcriptionTimeout')), 20000);
      } else {
        const form = new FormData();
        form.set('connectionId', session.active.id);
        form.set('audio', recording.audio, recording.filename);
        const result = await requestJson<{ text: string }>('/api/speech/transcriptions', {
          method: 'POST', body: form, signal,
        });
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

  return { state, connecting, error, pending, elapsed, start, stop, cancel };
}

import type { useTranslations } from 'use-intl';

import type { ActiveSpeech } from '@/app/models/active-speech';
import type { SpeechRealtimeSession } from '@/app/speech/schema';
import { monoPcmWav, pcmBytesPerSample, pcmSampleRate } from '@/app/speech/wav';
import { requestJson } from '@/shared/http/request-json';

import type { VoiceServerEvent } from '../../voice-events';
import { recordPcm } from './voice-recorder';

type Translate = ReturnType<typeof useTranslations>;
type AudioFile = { audio: Blob; filename: string };
type RecordingResult = { kind: 'realtime' } | ({ kind: 'file' } & AudioFile);
export type VoiceRecording = { stop: () => Promise<RecordingResult>; cancel: () => void };

function microphoneError(error: unknown, t: Translate) {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return t('errors.microphonePermission');
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return t('errors.microphoneMissing');
  if (name === 'NotReadableError' || name === 'AbortError') return t('errors.microphoneBusy');
  return t('errors.microphoneOpen');
}

async function openMicrophone(t: Translate) {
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

function recordMedia(stream: MediaStream, t: Translate): VoiceRecording {
  if (typeof MediaRecorder === 'undefined') throw new Error(t('errors.recordingUnsupported'));
  const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(value => MediaRecorder.isTypeSupported(value));
  const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
  const chunks: Blob[] = [];
  recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
  recorder.start(500);
  return {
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

function watchLevel(context: AudioContext, stream: MediaStream, onLevel: (level: number) => void) {
  let source: MediaStreamAudioSourceNode | undefined;
  let analyser: AnalyserNode | undefined;
  let frame = 0;
  function stop() {
    cancelAnimationFrame(frame);
    source?.disconnect();
    analyser?.disconnect();
    onLevel(0);
  }
  try {
    analyser = context.createAnalyser();
    analyser.fftSize = 64;
    analyser.smoothingTimeConstant = 0.72;
    source = context.createMediaStreamSource(stream);
    source.connect(analyser); // No connection to the speakers.
    const samples = new Float32Array(analyser.fftSize);
    const input = analyser;
    const sample = () => {
      try {
        input.getFloatTimeDomainData(samples);
        let energy = 0;
        for (const value of samples) energy += value * value;
        const audible = Math.max(0, Math.sqrt(energy / samples.length) - 0.012);
        const gated = audible * audible / (audible + 0.015);
        onLevel(Math.min(1, Math.sqrt(gated * 5)));
        frame = requestAnimationFrame(sample);
      } catch { stop(); }
    };
    frame = requestAnimationFrame(sample);
  } catch { stop(); }
  return stop;
}

export async function startVoiceRecording(active: ActiveSpeech, signal: AbortSignal, t: Translate, { onRelease, onRecording, onAudio, onLimit, onLevel }: {
  onRelease: (release: () => void) => void;
  onRecording: (recording: VoiceRecording) => void;
  onAudio: (audio: ArrayBuffer) => void;
  onLimit: () => void;
  onLevel?: (level: number) => void;
}) {
  const wav = active.protocol === 'file' && active.audioFormat === 'wav';
  const pcm = active.protocol === 'realtime' || wav;
  let context: AudioContext | undefined;
  const maxBytes = wav ? active.maxSeconds * pcmSampleRate * pcmBytesPerSample : 0;
  const closeContext = () => {
    if (context && context.state !== 'closed') void context.close().catch(() => {});
  };
  onRelease(closeContext);
  // Create the context while the initiating tap still grants user activation.
  if (pcm) {
    if (typeof AudioWorkletNode === 'undefined') throw new Error(t('errors.recordingUnsupported'));
    context = new AudioContext();
  } else if (onLevel) {
    try {
      context = new AudioContext();
      void context.resume().catch(() => {});
    } catch { /* The meter is optional on the MediaRecorder path. */ }
  }
  const stream = await openMicrophone(t);
  const stopTracks = () => stream.getTracks().forEach(track => track.stop());
  if (signal.aborted) { stopTracks(); return; }
  const stopLevel = context && onLevel ? watchLevel(context, stream, onLevel) : undefined;
  onRelease(() => { stopLevel?.(); stopTracks(); closeContext(); });
  if (!pcm || !context) { onRecording(recordMedia(stream, t)); return; }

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
      if (recordedBytes === maxBytes) onLimit();
    } else onAudio(audio);
  });
  if (signal.aborted) { recorder.cancel(); return; }
  onRecording({
    cancel: recorder.cancel,
    async stop() {
      await recorder.stop();
      if (!wav) return { kind: 'realtime' };
      if (!recordedBytes) throw new Error(t('errors.recordingEmpty'));
      return { kind: 'file', audio: monoPcmWav(chunks, pcmSampleRate), filename: 'recording.wav' };
    },
  });
}

export function transcribeVoice(connectionId: string, { audio, filename }: AudioFile, signal: AbortSignal) {
  const form = new FormData();
  form.set('connectionId', connectionId);
  form.set('audio', audio, filename);
  return requestJson<{ text: string }>('/api/speech/transcriptions', { method: 'POST', body: form, signal });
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

export function createRealtimeVoice(connectionId: string, signal: AbortSignal, t: Translate, { onReady, onEvent, onError }: {
  onReady: () => void;
  onEvent: (event: VoiceServerEvent) => void;
  onError: (message: string) => void;
}) {
  let socket: WebSocket | undefined;
  let ready = false;
  let sentAudio = false;
  let queued: ArrayBuffer[] = [];

  function readySocket() {
    if (ready && socket!.readyState === WebSocket.OPEN) return socket;
  }

  function flush(connection: WebSocket) {
    for (const audio of queued) {
      connection.send(JSON.stringify({ type: 'input_audio_buffer.append', audio: encodeAudio(audio) }));
      sentAudio ||= audio.byteLength > 0;
    }
    queued = [];
  }

  async function connect() {
    const result = await requestJson<SpeechRealtimeSession>('/api/speech/realtime', {
      method: 'POST', signal, body: JSON.stringify({ connectionId }),
    });
    signal.throwIfAborted();
    const connection = new WebSocket(result.url, ['realtime', `openai-insecure-api-key.${result.key}`]);
    socket = connection;
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => settled(new Error(t('errors.speechConnectTimeout'))), result.timeoutMs);
      function settled(error?: Error) {
        clearTimeout(timer);
        signal.removeEventListener('abort', aborted);
        if (error) reject(error);
        else resolve();
      }
      function aborted() { settled(new DOMException(t('common.cancelled'), 'AbortError')); }
      function disconnected(message: string) {
        settled(new Error(message));
        if (ready) onError(message);
      }
      signal.addEventListener('abort', aborted, { once: true });
      connection.onopen = () => connection.send(JSON.stringify({ type: 'session.update', session: result.session }));
      connection.onerror = () => disconnected(t('errors.speechNetwork'));
      connection.onclose = () => { if (!signal.aborted) disconnected(t('errors.speechClosed')); };
      connection.onmessage = event => {
        if (signal.aborted) return;
        try {
          const message = JSON.parse(event.data);
          if (message.type === 'session.updated') {
            ready = true;
            onReady();
            flush(connection);
            settled();
          } else onEvent(message);
        } catch {
          onError(t('errors.speechEvent'));
        }
      };
    });
  }

  return {
    connect,
    append(audio: ArrayBuffer) {
      queued.push(audio);
      const connection = readySocket();
      if (connection) flush(connection);
    },
    commit() {
      const connection = readySocket();
      if (!connection) throw new Error(t('errors.speechClosed'));
      flush(connection);
      if (!sentAudio) throw new Error(t('errors.recordingEmpty'));
      connection.send(JSON.stringify({ type: 'input_audio_buffer.commit' }));
    },
    close() { socket?.close(); },
  };
}

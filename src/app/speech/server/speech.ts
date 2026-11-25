import 'server-only';
import { text as t } from '@/app/i18n/server.mjs';

import type { ModelProviders } from '@/app/models/server/providers';
import type { AppConfig } from '@/app/config.mjs';
import { ApiError } from '@/shared/http/api-error';

import { fileTranscript, realtimeSession, testTarget } from './transcription';
import { synthesisAdapters } from './synthesis';

import { fitsSpeechLimit } from '../providers';

export class Speech {
  constructor(
    private readonly config: AppConfig,
    private readonly models: ModelProviders,
  ) {}

  async connect(connectionId: string, signal: AbortSignal) {
    const target = await this.models.speechTarget(connectionId, signal);
    if (target.protocol === 'file')
      throw new ApiError(409, 'speech_protocol_unsupported', t('errors.fileSpeechProtocol'));
    return realtimeSession(target, signal, this.config.timeouts);
  }

  async transcribe(connectionId: string, audio: Blob, filename: string, signal: AbortSignal) {
    const target = await this.models.speechTarget(connectionId, signal);
    if (target.protocol === 'realtime')
      throw new ApiError(409, 'speech_protocol_unsupported', t(target.kind === 'chatgpt' ? 'errors.chatgptSpeechProtocol' : 'errors.realtimeSpeechProtocol'));
    return fileTranscript(target, audio, filename, signal, this.config.timeouts);
  }

  async test(connectionId: string, signal: AbortSignal) {
    const target = await this.models.speechTarget(connectionId, signal);
    return testTarget(target, signal, this.config.timeouts);
  }

  async synthesize(text: string, signal: AbortSignal) {
    const target = await this.models.synthesisTarget(signal);
    if (!fitsSpeechLimit(text, target.textLimit)) throw new ApiError(413, 'speech_text_limit', t('speech.selectShorter'));
    return synthesisAdapters[target.providerId](target, text, this.config.timeouts.speechSynthesisMs, signal);
  }
}

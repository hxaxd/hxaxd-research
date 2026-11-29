'use client';

import './FloatingVoiceAssistant.css';

import { Check, LoaderCircle, Mic, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import type { ReadingContext } from '@/app/files/schema';
import { activeSpeech } from '@/app/models/active-speech';
import type { ThinkingLevel } from '@/app/models/schema';
import { useSpeechSettings } from '@/app/models/use-speech-settings';
import { useConversationStream } from '../use-conversation-stream';
import type { useMessageDelivery } from '../use-message-delivery';
import { useVoiceInput } from './use-voice-input';

type Target = { id: string; url: string; conversationId: string };

export function FloatingVoiceAssistant({ workspaceId, model, thinkingLevel, reading, secondaryReading, delivery, referenceConversation, onReveal }: {
  workspaceId: string;
  model: string;
  thinkingLevel?: ThinkingLevel;
  reading: ReadingContext | null;
  secondaryReading: ReadingContext | null;
  delivery: ReturnType<typeof useMessageDelivery>;
  referenceConversation: () => Promise<string>;
  onReveal: (conversationId?: string) => void;
}) {
  const t = useTranslations();
  const { settings } = useSpeechSettings();
  const active = activeSpeech(settings, t);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState('');
  const [target, setTarget] = useState<Target | null>(null);
  const voice = useVoiceInput({ text, onTextChange: setText, onComplete: transcript => { void send(transcript); } });
  if (!active || !model) return null;

  async function send(transcript: string) {
    setSending(true);
    try {
      const conversationId = await referenceConversation();
      const url = `/api/workspaces/${workspaceId}/conversations/${conversationId}`;
      const id = crypto.randomUUID();
      delivery.send(url, { id, text: transcript, model, thinkingLevel, reading, secondaryReading, queueIfBusy: true });
      setTarget({ id, url, conversationId });
    } catch (error) {
      setFailure((error as Error).message || t('speech.quickVoiceFailed'));
    } finally {
      setSending(false);
    }
  }

  const elapsed = `${Math.floor(voice.elapsed / 60)}:${String(voice.elapsed % 60).padStart(2, '0')}`;
  return <div className="quick-voice">
    {target ? <VoiceReply key={target.id} target={target} delivery={delivery} onReveal={() => onReveal(target.conversationId)} onClear={() => setTarget(null)} />
      : sending || failure ? <VoiceStatus error={failure} onReveal={() => onReveal()} onClear={() => setFailure('')} />
      : voice.state !== 'idle' ? <div className="quick-voice-pill">
        <div className="quick-voice-progress" role="status">
          {voice.state === 'recording' && !voice.connecting ? <span className="recording-dot" aria-hidden="true" />
            : <LoaderCircle size={15} className="tool-spinner" aria-hidden="true" />}
          <time className="voice-time" aria-label={t('speech.recordingTime', { value0: elapsed })}>{elapsed}</time>
          <span>{voice.pending || text || t(voice.state === 'permission' ? 'speech.permissionPending' : voice.state === 'finishing'
            ? 'speech.processing' : voice.connecting ? 'speech.connecting' : 'speech.recording')}</span>
        </div>
        <button type="button" className="icon-button" aria-label={t('speech.cancel')} title={t('speech.cancel')} onClick={voice.cancel}>
          <X size={18} aria-hidden="true" />
        </button>
        <button type="button" className="icon-button" aria-label={t('speech.quickVoiceSend')} title={t('speech.quickVoiceSend')}
          disabled={voice.state !== 'recording'} onClick={() => void voice.stop()}><Check size={18} aria-hidden="true" /></button>
      </div> : <>
        {voice.error && <span className="quick-voice-pill quick-voice-error" role="alert">{voice.error}</span>}
        <button type="button" className="icon-button quick-voice-mic" aria-label={t('speech.quickVoice')} title={t('speech.quickVoice')}
          onClick={() => { setText(''); void voice.start(active); }}><Mic size={20} aria-hidden="true" /></button>
      </>}
  </div>;
}

function VoiceReply({ target, delivery, onReveal, onClear }: {
  target: Target; delivery: ReturnType<typeof useMessageDelivery>; onReveal: () => void; onClear: () => void;
}) {
  const t = useTranslations();
  const { snapshot } = useConversationStream(target.url);
  const outgoing = delivery.byUrl[target.url]?.find(item => item.input.id === target.id);
  const run = snapshot?.run?.id === target.id ? snapshot.run : null;
  const completed = run?.status === 'completed' || (!run && snapshot?.messages.some(message => message.id === target.id) &&
    !snapshot.queue.some(message => message.id === target.id));
  const failed = outgoing?.status === 'failed' || outgoing?.status === 'stopped' || run?.status === 'failed' || run?.status === 'cancelled';
  return <VoiceStatus complete={completed} error={failed ? (outgoing?.error || snapshot?.error || t('speech.quickVoiceFailed')) : ''}
    onReveal={onReveal} onClear={onClear} />;
}

function VoiceStatus({ complete, error, onReveal, onClear }: {
  complete?: boolean; error: string; onReveal: () => void; onClear: () => void;
}) {
  const t = useTranslations();
  const label = t(error ? 'speech.quickVoiceView' : complete ? 'speech.quickVoiceAnswered' : 'speech.quickVoiceAnswering');
  return <div className="quick-voice-pill quick-voice-status" data-failed={!!error}>
    <button type="button" className="quick-voice-reply" aria-label={label} onClick={onReveal}>
      {error ? <span className="quick-voice-error" title={error}>{error}</span>
        : complete ? <Check size={16} aria-hidden="true" /> : <span className="quick-voice-dot" aria-hidden="true" />}
      <span role="status">{label}</span>
    </button>
    {(complete || error) && <button type="button" className="icon-button" aria-label={t('common.close')} title={t('common.close')}
      onClick={onClear}><X size={16} aria-hidden="true" /></button>}
  </div>;
}

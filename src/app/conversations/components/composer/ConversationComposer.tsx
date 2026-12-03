'use client';

import '../../conversations.css';
import './ConversationComposer.css';

import { ArrowUp, Check, ListEnd, LoaderCircle, Mic, Square, X } from 'lucide-react';
import { useCallback, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useTranslations } from 'use-intl';

import type { ReadingContext } from '@/app/files/schema';
import { activeSpeech, speechUnavailable } from '@/app/models/active-speech';
import type { ThinkingLevel } from '@/app/models/schema';
import { useSpeechSettings } from '@/app/models/use-speech-settings';
import { openSettings } from '@/app/settings/components/open-settings';
import { useSendShortcut } from '@/app/settings/components/use-general-preferences';
import { requestJson } from '@/shared/http/request-json';

import type { ContextUsage, ConversationQuote, ConversationRun, QueuedMessage, SendMessage } from '../../schema';
import type { SkillCommand } from '../../skill-command';
import { AttachmentPicker, ComposerAttachments } from './ComposerAttachments';
import { ContextUsageIndicator } from './ContextUsageIndicator';
import { useComposerAttachments } from './use-composer-attachments';
import { ComposerQueue } from './ComposerQueue';
import { ComposerReferences } from './ComposerReferences';
import { SlashCommandMenu, useSlashCommandMenu } from './SlashCommandMenu';
import { useConversationDraft, type ConversationDrafts } from './use-conversation-drafts';
import { useVoiceInput } from './use-voice-input';

function clock(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

export function ConversationComposer({
  url, workspaceId, skillCommands, model, thinkingLevel, run, queue, drafts, conversationId, onClearReading, onOpenReading,
  reading, secondaryReading, connected, delivering, onSend, supportsImages, modelControl,
  contextUsage, compacting, canCompact, onCompact, compactError, onClearCompactError, onOpenDocument, onFilesChanged,
}: {
  url: string;
  workspaceId: string;
  contextUsage?: ContextUsage | null;
  compacting: boolean;
  canCompact: boolean;
  onCompact: (instructions: string, onStart?: () => void) => Promise<void>;
  compactError: string;
  onClearCompactError: () => void;
  onOpenDocument: (target: ReadingContext) => void;
  onFilesChanged: (paths: string[]) => void;
  skillCommands: SkillCommand[];
  model: string;
  thinkingLevel?: ThinkingLevel;
  run: ConversationRun | null;
  queue: QueuedMessage[];
  drafts: ConversationDrafts;
  conversationId: string;
  onClearReading: () => void;
  onOpenReading: () => void;
  reading: ReadingContext | null;
  secondaryReading: ReadingContext | null;
  connected: boolean;
  delivering: boolean;
  onSend: (input: SendMessage) => void;
  supportsImages: boolean;
  modelControl: ReactNode;
}) {
  const t = useTranslations();
  const { text, clips, quotes, attachments } = useConversationDraft(drafts, conversationId);
  const area = useRef<HTMLDivElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const files = useComposerAttachments({ area, textarea, workspaceId, conversationId, drafts, onFilesChanged });
  const onQuotesChange = useCallback((quotes: ConversationQuote[]) =>
    drafts.update(conversationId, draft => ({ ...draft, quotes })), [drafts, conversationId]);
  const sendShortcut = useSendShortcut();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [voiceNotice, setVoiceNotice] = useState('');
  const { settings, error: speechError } = useSpeechSettings();
  const active = activeSpeech(settings, t);
  const voice = useVoiceInput({ text, onTextChange: changeText, textarea });
  const dictating = voice.state !== 'idle';
  const running = run?.status === 'accepted' || run?.status === 'running';
  const compactMatch = /^\/compact(?:\s+([\s\S]*))?$/.exec(text.trim());
  const slash = useSlashCommandMenu({ text, skillCommands, enabled: !submitting && !dictating, onChoose(value) {
    changeText(value);
    textarea.current?.focus();
  }, onCompact() { compact('', true); } });
  const hasContent = Boolean(text.trim() || clips.length || quotes.length || attachments.length);
  const canSend = hasContent && !dictating && (compactMatch || (model && !compacting && !files.busy && !delivering && (!clips.length || supportsImages)));
  const sendLabel = t(compactMatch ? 'conversations.compactContext' : running || queue.length ? 'conversations.queueMessage' : 'conversations.sendMessage');
  const voiceSettingsLoading = !settings && !speechError;
  const voiceLabel = voiceSettingsLoading ? t('speech.settingsLoading')
    : active ? t('speech.startWith', { value0: active.name }) : t('speech.notConfigured');

  function openModelSettings() {
    openSettings('models');
  }

  function changeText(value: string) {
    drafts.update(conversationId, draft => ({ ...draft, text: value }));
    slash.reset();
  }

  function startVoice() {
    if (!active) {
      setVoiceNotice(speechError ? t('speech.settingsError', { value0: speechError })
        : settings ? t('speech.startError', { value0: speechUnavailable(settings, t) }) : t('speech.settingsLoading'));
      openModelSettings();
      return;
    }
    setVoiceNotice('');
    void voice.start(active);
  }

  async function runAction(action: () => Promise<unknown>) {
    setSubmitting(true);
    setError('');
    try {
      await action();
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  function compact(instructions: string, fromCommand = false) {
    if (submitting || dictating) return;
    setError('');
    void onCompact(instructions, fromCommand ? () => changeText('') : undefined);
  }

  function send() {
    if (submitting || !canSend) return;
    if (compactMatch) {
      compact(compactMatch[1] ?? '', true);
      return;
    }
    onSend({
      id: crypto.randomUUID(),
      text: text.trim() || t(attachments.length ? 'conversations.explainAttachment' : quotes.length ? 'conversations.explainQuote' : 'conversations.explainImage'),
      model, thinkingLevel, reading, secondaryReading, clips, quotes, attachments, queueIfBusy: true,
    });
    drafts.clear(conversationId);
    setError('');
    onClearCompactError();
    slash.reset();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === 'Enter' && !event.shiftKey && !event.altKey && compactMatch) {
      event.preventDefault();
      send();
      return;
    }
    if (slash.handleKeyDown(event)) return;
    if (event.key !== 'Enter' || event.shiftKey || event.altKey) return;
    const modifier = event.ctrlKey || event.metaKey;
    const sendOnEnter = sendShortcut === 'enter' ||
      (sendShortcut === 'auto' && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
    if (modifier || sendOnEnter) {
      event.preventDefault();
      send();
    }
  }

  return (
    <div className="composer-area" ref={area}>
      {files.dragging && <div className="composer-drop-overlay" role="status">{t('conversations.dropAttachment')}</div>}
      {files.uploading && <p className="composer-upload-status" role="status"><LoaderCircle size={14} className="tool-spinner" aria-hidden="true" />{t('conversations.uploadingAttachment')}</p>}
      {files.error && <p className="error-message" role="alert">{files.error}</p>}
      {(error || compactError) && <p className="error-message" role="alert">{error || compactError}</p>}
      {voiceNotice && !active && <p className="model-notice" role="status">{voiceNotice}</p>}
      {voice.error && <div className="voice-error" role="alert">
        <span>{voice.error}</span>
        <button type="button" className="text-action" onClick={openModelSettings}>{t('speech.settings')}</button>
      </div>}
      <ComposerQueue url={url} queue={queue} running={running || compacting} disabled={submitting || !connected} runAction={runAction} />
      {!compactMatch && !!clips.length && model && !supportsImages && <p className="model-notice" role="status">{t('models.noImages')}</p>}
      <div className="composer">
        <ComposerReferences reading={reading} secondaryReading={secondaryReading} onOpenReading={onOpenReading} onClearReading={onClearReading}
          quotes={quotes} onQuotesChange={onQuotesChange} />
        <ComposerAttachments attachments={attachments} clips={clips} onOpenDocument={onOpenDocument}
          onRemoveFile={path => drafts.update(conversationId, draft => ({ ...draft, attachments: draft.attachments.filter(file => file !== path) }))}
          onRemoveImage={index => drafts.update(conversationId, draft => ({ ...draft, clips: draft.clips.filter((_, i) => i !== index) }))} />
        <SlashCommandMenu {...slash.menu} />
        <div className="composer-entry" hidden={dictating && !text && !running}>
          <div className="composer-field" data-value={text}>
            <textarea rows={1} ref={textarea} aria-label={t('conversations.message')} placeholder={t('conversations.writeMessage')}
              aria-autocomplete="list" {...slash.textareaAria} value={text} maxLength={100000}
              onChange={event => changeText(event.target.value)} onKeyDown={handleKeyDown} onPaste={files.onPaste} />
          </div>
          <div className="composer-toolbar">
            {!dictating && <div className="composer-tools">
              <AttachmentPicker disabled={files.busy} onFiles={files.addFiles} />
              {modelControl}
              <ContextUsageIndicator usage={contextUsage} compacting={compacting}
                disabled={!canCompact || submitting} onCompact={() => compact('')} />
            </div>}
            <div className="composer-controls">
              {!dictating && <button type="button" className="icon-button voice-button" data-ready={!!active}
                aria-label={voiceLabel} title={voiceLabel} disabled={voiceSettingsLoading} onClick={startVoice}>
                {voiceSettingsLoading ? <LoaderCircle size={18} className="tool-spinner" aria-hidden="true" /> : <Mic size={19} aria-hidden="true" />}
              </button>}
              {running && <button type="button" className="send-button stop" aria-label={t('conversations.stopAnswer')}
                title={t('conversations.stopAnswer')} disabled={submitting}
                onClick={() => void runAction(() => requestJson(`${url}/stop`, {
                  method: 'POST', body: JSON.stringify({ id: run.id }),
                }))}>
                <Square size={14} fill="currentColor" aria-hidden="true" />
              </button>}
              {!dictating && hasContent && <button type="button" className="send-button" aria-label={sendLabel} title={sendLabel}
                disabled={submitting || !canSend} onClick={send}>
                {!compactMatch && (running || queue.length) ? <ListEnd size={19} aria-hidden="true" /> : <ArrowUp size={19} aria-hidden="true" />}
              </button>}
            </div>
          </div>
        </div>
        {dictating && <div className="dictation">
          <button type="button" className="icon-button voice-cancel" aria-label={t('speech.cancel')}
            title={t('speech.cancel')} onClick={voice.cancel}><X size={18} aria-hidden="true" /></button>
          <div className="dictation-status" role="status">
            {voice.state === 'recording' && !voice.connecting
              ? <><span className="recording-dot" aria-hidden="true" /><span className="voice-waveform" aria-hidden="true"><i /><i /><i /><i /></span></>
              : <LoaderCircle size={15} className="tool-spinner" aria-hidden="true" />}
            <span>{voice.pending || t(voice.state === 'permission' ? 'speech.permissionPending' : voice.state === 'finishing'
              ? 'speech.processing' : voice.connecting ? 'speech.connecting' : 'speech.recording')}</span>
          </div>
          {voice.state === 'recording' && <>
            <time className="voice-time" aria-label={t('speech.recordingTime', { value0: clock(voice.elapsed) })}>{clock(voice.elapsed)}</time>
            <button type="button" className="voice-confirm" aria-label={t('speech.stopRecording')}
              title={t('speech.stopRecording')} onClick={() => void voice.stop()}><Check size={18} aria-hidden="true" /></button>
          </>}
        </div>}
      </div>
    </div>
  );
}

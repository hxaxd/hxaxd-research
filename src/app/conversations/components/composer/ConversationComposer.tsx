'use client';

import './ConversationComposer.css';

import { ArrowUp, ListEnd, LoaderCircle, Maximize2, Mic, Minimize2, Square } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useTranslations } from 'use-intl';

import { isRunning } from '../../task-status';
import type { ReadingContext } from '@/app/files/schema';
import { activeSpeech, speechUnavailable } from '@/app/models/active-speech';
import type { ThinkingLevel } from '@/app/models/schema';
import { useSpeechSettings } from '@/app/models/use-speech-settings';
import { openSettings } from '@/app/settings/components/open-settings';
import { useSendShortcut } from '@/app/settings/components/use-general-preferences';
import { requestJson } from '@/shared/http/request-json';

import type { ContextUsage, ConversationRun, QueuedMessage, SendMessage } from '../../schema';
import type { SkillCommand } from '@/app/skills/commands';
import { ComposerActionsMenu } from './ComposerActionsMenu';
import { ComposerAttachments } from './ComposerAttachments';
import { ComposerDictationBar } from './ComposerDictationBar';
import { ComposerNotice } from './ComposerNotice';
import { ComposerQueue } from './ComposerQueue';
import { ComposerReferences } from './ComposerReferences';
import { ContextUsageIndicator } from './ContextUsageIndicator';
import { composeMessageText, maxMessageLength, type PastedText } from './pasted-text';
import { SlashCommandMenu, useSlashCommandMenu } from './SlashCommandMenu';
import { useComposerAttachments } from './use-composer-attachments';
import { useConversationDraft, type ConversationDrafts } from './use-conversation-drafts';
import { useVoiceInput } from './use-voice-input';

export function ConversationComposer({
  url, workspaceId, fileRevision, recentFiles, skillCommands, model, thinkingLevel, run, queue, drafts, conversationId,
  onClearReading, onOpenReading, reading, secondaryReading, connected, delivering, onSend, supportsImages, modelControl,
  contextUsage, compacting, canCompact, onCompact, compactError, onClearCompactError, onOpenDocument, onFilesChanged,
}: {
  url: string;
  workspaceId: string;
  fileRevision: number;
  recentFiles: string[];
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
  const { text, clips, quotes, attachments, pastes } = useConversationDraft(drafts, conversationId);
  const area = useRef<HTMLDivElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const files = useComposerAttachments({ area, textarea, workspaceId, conversationId, drafts, onFilesChanged });
  const sendShortcut = useSendShortcut();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [voiceNotice, setVoiceNotice] = useState('');
  const [dismissedImages, setDismissedImages] = useState<{ clips: typeof clips; model: string }>();
  const [expanded, setExpanded] = useState(false);
  const { settings, error: speechError } = useSpeechSettings();
  const active = activeSpeech(settings, t);
  const voice = useVoiceInput({ text, onTextChange: changeText, textarea, measureLevel: true, onComplete: (_, fullText, mode) => {
    if (mode === 'send') send(fullText);
  } });
  const dictating = voice.state !== 'idle';
  const wasDictating = useRef(false);
  const [showDraftWhileRecording, setShowDraftWhileRecording] = useState(false);
  useLayoutEffect(() => {
    if (!dictating && wasDictating.current) textarea.current?.focus({ preventScroll: true });
    wasDictating.current = dictating;
  }, [dictating]);

  const running = isRunning(run);
  const queued = running || (!!run && queue.length > 0);
  const compactMatch = /^\/compact(?:\s+([\s\S]*))?$/.exec(text.trim());
  const slash = useSlashCommandMenu({ text, skillCommands, enabled: !submitting && !dictating, onChoose: chooseSkill,
    onCompact() { compact('', true); } });
  const hasContent = Boolean(text.trim() || clips.length || quotes.length || attachments.length || pastes.length);
  const canDeliver = Boolean(model && !compacting && !files.busy && !delivering && (!clips.length || supportsImages));
  const canSend = hasContent && !dictating && !submitting && (!!compactMatch || canDeliver);
  const voicePrimary = !running && !hasContent;
  const sendLabel = t(compactMatch ? 'conversations.compactContext' : queued ? 'conversations.queueMessage' : 'conversations.sendMessage');
  const voiceSettingsLoading = !settings && !speechError;
  const voiceLabel = voiceSettingsLoading ? t('speech.settingsLoading')
    : active ? t('speech.startWith', { value0: active.name }) : t('speech.notConfigured');
  const expandable = expanded || text.split('\n', 4).length >= 4 || text.length >= 220;
  const expandLabel = t(expanded ? 'conversations.collapseInput' : 'conversations.expandInput');
  const ExpandIcon = expanded ? Minimize2 : Maximize2;
  const disableCompact = !canCompact || submitting || compacting;

  function focusInput() { textarea.current?.focus({ preventScroll: true }); }
  function openModelSettings() { openSettings('models'); }

  function changeText(value: string) {
    drafts.update(conversationId, draft => ({ ...draft, text: value }));
    slash.reset();
  }

  function chooseSkill(value: string) { changeText(value); focusInput(); }

  function startVoice() {
    if (!active) {
      setVoiceNotice(speechError ? t('speech.settingsError', { value0: speechError })
        : settings ? t('speech.startError', { value0: speechUnavailable(settings, t) }) : t('speech.settingsLoading'));
      openModelSettings();
      return;
    }
    setVoiceNotice('');
    setShowDraftWhileRecording(hasContent || files.busy);
    void voice.start(active);
  }

  async function runAction(action: () => Promise<unknown>) {
    setSubmitting(true);
    setError('');
    try { await action(); }
    catch (error) { setError((error as Error).message); }
    finally { setSubmitting(false); }
  }

  function compact(instructions: string, fromCommand = false) {
    if (submitting || dictating) return;
    setError('');
    void onCompact(instructions, fromCommand ? () => { changeText(''); setExpanded(false); } : undefined);
  }

  function send(overrideText?: string) {
    if (overrideText === undefined && !canSend) return;
    if (overrideText !== undefined && (!canDeliver || submitting)) return;
    if (overrideText === undefined && compactMatch) { compact(compactMatch[1] ?? '', true); return; }
    const draft = drafts.get(conversationId);
    const message = composeMessageText(overrideText ?? draft.text, draft.pastes);
    if (!message && !draft.attachments.length && !draft.quotes.length && !draft.clips.length) return;
    onSend({
      id: crypto.randomUUID(),
      text: message || t(draft.attachments.length ? 'conversations.explainAttachment' : draft.quotes.length ? 'conversations.explainQuote' : 'conversations.explainImage'),
      model, thinkingLevel, reading, secondaryReading, clips: draft.clips, quotes: draft.quotes, attachments: draft.attachments, queueIfBusy: true,
    });
    if (document.activeElement?.matches('.send-button:focus-visible')) focusInput();
    drafts.clear(conversationId);
    setExpanded(false);
    setError('');
    onClearCompactError();
    slash.reset();
  }

  function removePaste(id: string) {
    drafts.update(conversationId, draft => ({ ...draft, pastes: draft.pastes.filter(item => item.id !== id) }));
  }

  function expandPaste(paste: PastedText) {
    drafts.update(conversationId, draft => ({ ...draft, text: composeMessageText(draft.text, [paste]),
      pastes: draft.pastes.filter(item => item.id !== paste.id) }));
    slash.reset();
    focusInput();
  }

  function restoreQueued(value: string) {
    drafts.update(conversationId, draft => ({ ...draft, text: [draft.text, value].filter(Boolean).join('\n\n') }));
    slash.reset();
    focusInput();
  }

  function handleDictationKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (!dictating || event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      voice.cancel();
    } else if (event.key === 'Enter' && !event.shiftKey && !event.altKey) {
      const modified = event.ctrlKey || event.metaKey;
      // A focused secondary button must still be operable with plain Enter.
      if (!modified && event.target instanceof HTMLButtonElement && !event.target.classList.contains('voice-confirm')) return;
      event.preventDefault();
      event.stopPropagation();
      if (voice.state === 'recording' && !event.repeat) void voice.stop(modified && canDeliver && !submitting ? 'send' : 'draft');
    }
  }

  function handleInputKeys(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (dictating || event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === 'Enter' && !event.shiftKey && !event.altKey && compactMatch) {
      event.preventDefault(); send(); return;
    }
    if (slash.handleKeyDown(event) || event.key !== 'Enter' || event.shiftKey || event.altKey) return;
    const sendOnEnter = sendShortcut === 'enter' ||
      (sendShortcut === 'auto' && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
    if (event.ctrlKey || event.metaKey || sendOnEnter) { event.preventDefault(); send(); }
  }

  const imageNotice = !compactMatch && clips.length && model && !supportsImages &&
    (dismissedImages?.clips !== clips || dismissedImages.model !== model) ? t('models.noImages') : '';
  const notice = files.error ? { message: files.error, onClose: files.clearError }
    : error ? { message: error, onClose: () => setError('') }
    : compactError ? { message: compactError, onClose: onClearCompactError }
    : voice.error ? { message: voice.error, onClose: voice.clearError, onSettings: openModelSettings }
    : voiceNotice && !active ? { message: voiceNotice, onClose: () => setVoiceNotice(''), onSettings: openModelSettings }
    : imageNotice ? { message: imageNotice, onClose: () => setDismissedImages({ clips, model }) } : null;

  return <div className="composer-area" ref={area}>
    {files.dropKind && <div className="composer-drop-overlay" role="status">
      {t(files.dropKind === 'files' ? 'conversations.dropAttachment' : 'conversations.dropMaterial')}
    </div>}
    {notice && <ComposerNotice {...notice} />}
    <ComposerQueue url={url} queue={queue} running={running || compacting} disabled={submitting || !connected || dictating}
      runAction={runAction} onEdit={restoreQueued} />
    <div className="composer-anchor">
      <div className="composer" onKeyDownCapture={handleDictationKeys}>
        <ComposerReferences reading={reading} secondaryReading={secondaryReading} onOpenReading={onOpenReading} onClearReading={onClearReading}
          quotes={quotes} onQuotesChange={next => drafts.update(conversationId, draft => ({ ...draft, quotes: next }))} />
        <ComposerAttachments attachments={attachments} clips={clips} pastes={pastes} pendingUploads={files.pendingUploads} onOpenDocument={onOpenDocument}
          onCancelUpload={id => { files.cancelUpload(id); focusInput(); }} onRemovePaste={removePaste} onExpandPaste={expandPaste}
          canExpandPaste={paste => text.trim().length + (text.trim() ? 2 : 0) + paste.text.trim().length <= maxMessageLength}
          onRemoveFile={path => drafts.update(conversationId, draft => ({ ...draft, attachments: draft.attachments.filter(file => file !== path) }))}
          onRemoveImage={index => drafts.update(conversationId, draft => ({ ...draft, clips: draft.clips.filter((_, i) => i !== index) }))} />
        <div className="composer-entry" hidden={dictating && !showDraftWhileRecording} data-expanded={expanded} data-expandable={expandable}>
          <div className="composer-field" data-value={text}>
            <textarea rows={1} ref={textarea} aria-label={t('conversations.message')}
              placeholder={t(queued ? 'conversations.writeQueuedMessage' : 'conversations.writeMessage')}
              aria-autocomplete="list" {...slash.textareaAria} value={text} maxLength={maxMessageLength}
              onChange={event => changeText(event.target.value)} onKeyDown={handleInputKeys} onPaste={files.onPaste} />
          </div>
          {expandable && <button type="button" className="icon-button composer-expand" aria-label={expandLabel} title={expandLabel}
            aria-expanded={expanded} onClick={() => setExpanded(value => !value)}><ExpandIcon size={16} aria-hidden="true" /></button>}
          {!dictating && <div className="composer-toolbar">
            <div className="composer-tools">
              <ComposerActionsMenu workspaceId={workspaceId} fileRevision={fileRevision} recentFiles={recentFiles} skillCommands={skillCommands}
                usage={contextUsage} compacting={compacting} disableCompact={disableCompact} onCompact={() => compact('')}
                onFiles={files.addFiles} onAttach={files.attachMaterial} onSkill={changeText} focusInput={focusInput} />
              {modelControl}
              {(compacting || (contextUsage?.percent ?? 0) >= 60) && <ContextUsageIndicator usage={contextUsage} compacting={compacting}
                disabled={disableCompact} onCompact={() => compact('')} />}
            </div>
            <div className="composer-controls">
              <button type="button" className="icon-button voice-button" data-primary={voicePrimary} data-ready={!!active}
                aria-label={voiceLabel} title={voiceLabel} disabled={voiceSettingsLoading} onClick={startVoice}>
                {voiceSettingsLoading ? <LoaderCircle size={18} className="tool-spinner" aria-hidden="true" /> : <Mic size={19} aria-hidden="true" />}
              </button>
              {running && <button type="button" className="send-button stop" aria-label={t('conversations.stopAnswer')}
                title={t('conversations.stopAnswer')} disabled={submitting}
                onClick={() => void runAction(() => requestJson(`${url}/stop`, { method: 'POST', body: JSON.stringify({ id: run.id }) }))}>
                <Square size={14} fill="currentColor" aria-hidden="true" />
              </button>}
              {hasContent && <button type="button" className="send-button" aria-label={sendLabel} title={sendLabel} disabled={!canSend} onClick={() => send()}>
                {!compactMatch && queued ? <ListEnd size={19} aria-hidden="true" /> : <ArrowUp size={19} aria-hidden="true" />}
              </button>}
            </div>
          </div>}
        </div>
        {dictating && <ComposerDictationBar voice={voice} queued={queued} canSend={canDeliver && !submitting} />}
      </div>
      <SlashCommandMenu {...slash.menu} />
    </div>
  </div>;
}

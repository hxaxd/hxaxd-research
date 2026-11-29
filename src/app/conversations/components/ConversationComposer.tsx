'use client';

import '../conversations.css';
import './ConversationComposer.css';
import { useSendShortcut } from '@/app/settings/components/use-general-preferences';

import { useTranslations } from 'use-intl';

import {
  ArrowUp,
  Check,
  ListEnd,
  LoaderCircle,
  Mic,
  Square,
  X,
} from 'lucide-react';
import { useCallback, useId, useRef, useState, type ReactNode } from 'react';

import type { ImageClip, ReadingContext } from '@/app/files/schema';
import {
  activeSpeech,
  speechUnavailable,
} from '@/app/models/active-speech';
import { useSpeechSettings } from '@/app/models/use-speech-settings';
import { openSettings } from '@/app/settings/components/open-settings';
import { requestJson } from '@/shared/http/request-json';

import type { ThinkingLevel } from '@/app/models/schema';

import type { ConversationQuote, ConversationRun, QueuedMessage, SendMessage } from '../schema';
import { skillCommandPrefix, type SkillCommand } from '../skill-command';
import { ComposerReferences } from './ComposerReferences';
import { useConversationDraft, type ConversationDrafts } from './use-conversation-drafts';
import { useVoiceInput } from './use-voice-input';

function clock(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

export function ConversationComposer({
  url,
  skillCommands,
  model,
  thinkingLevel,
  run,
  queue,
  drafts, conversationId, onClearReading, onOpenReading,
  reading, secondaryReading,
  connected,
  delivering,
  onSend,
  supportsImages,
  modelControl,
}: {
  url: string;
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
  const { text, clips, quotes } = useConversationDraft(drafts, conversationId);
  const onClipsChange = useCallback((clips: ImageClip[]) =>
    drafts.update(conversationId, draft => ({ ...draft, clips })), [drafts, conversationId]);
  const onQuotesChange = useCallback((quotes: ConversationQuote[]) =>
    drafts.update(conversationId, draft => ({ ...draft, quotes })), [drafts, conversationId]);
  const sendShortcut = useSendShortcut();
  const [skillIndex, setSkillIndex] = useState<number | null>(null);
  const [dismissedSkills, setDismissedSkills] = useState(false);
  const skillListId = useId();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [voiceNotice, setVoiceNotice] = useState('');
  const textarea = useRef<HTMLTextAreaElement>(null);
  const { settings, error: speechError } = useSpeechSettings();
  const active = activeSpeech(settings, t);
  const voice = useVoiceInput({ text, onTextChange: changeText, textarea });
  const running = run?.status === 'accepted' || run?.status === 'running';
  const skillInput = text.trimStart();
  const skills = !dismissedSkills && !submitting && voice.state === 'idle' &&
    skillInput.startsWith('/') && !/\s/.test(skillInput)
    ? skillCommands.filter(skill => `${skillCommandPrefix}${skill.name}`.startsWith(skillInput))
    : [];
  const hasContent = Boolean(text.trim() || clips.length || quotes.length);
  const canSend = hasContent &&
    model &&
    !delivering &&
    voice.state === 'idle' &&
    (!clips.length || supportsImages);
  const sendLabel = t(running || queue.length ? 'conversations.queueMessage' : 'conversations.sendMessage');

  function openModelSettings() {
    openSettings('models');
  }

  function changeText(value: string) {
    drafts.update(conversationId, draft => ({ ...draft, text: value }));
    setSkillIndex(null);
    setDismissedSkills(false);
  }

  function chooseSkill(skill: SkillCommand) {
    changeText(`${skillCommandPrefix}${skill.name} `);
    textarea.current?.focus();
  }

  const voiceSettingsLoading = !settings && !speechError;
  const dictating = voice.state !== 'idle';
  const voiceLabel = voiceSettingsLoading ? t('speech.settingsLoading')
    : active ? t('speech.startWith', { value0: active.name }) : t('speech.notConfigured');

  function startVoice() {
    if (!active) {
      setVoiceNotice(
        speechError
          ? t('speech.settingsError', {value0: speechError})
          : settings
            ? t('speech.startError', {value0: speechUnavailable(settings, t)})
            : t('speech.settingsLoading'),
      );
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

  function send() {
    if (submitting || !canSend) return;
    onSend({
      id: crypto.randomUUID(),
      text: text.trim() || (quotes.length ? t('conversations.explainQuote') : t('conversations.explainImage')),
      model,
      thinkingLevel,
      reading,
      secondaryReading,
      clips,
      quotes,
      queueIfBusy: true,
    });
    drafts.update(conversationId, () => ({ text: '', clips: [], quotes: [] }));
    setSkillIndex(null);
    setDismissedSkills(false);
  }

  return (
    <div className="composer-area">
      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
      {voiceNotice && !active && (
        <p className="model-notice" role="status">
          {voiceNotice}
        </p>
      )}
      {voice.error && (
        <div className="voice-error" role="alert">
          <span>{voice.error}</span>
          <button type="button" className="text-action" onClick={openModelSettings}>
            {t('speech.settings')}
          </button>
        </div>
      )}
      {!!queue.length && <section className="composer-queue" aria-label={t('conversations.queuedMessages')}>
        <div className="composer-queue-heading">
          <span role="status">{t(running ? 'conversations.queuedMessages' : 'conversations.queuePaused')} · {queue.length}</span>
          {!running && <button className="text-action" type="button" disabled={submitting || !connected}
            onClick={() => void runAction(() => requestJson(`${url}/queue`, { method: 'POST' }))}>
            {t('conversations.resumeQueue')}
          </button>}
        </div>
        <ol>
          {queue.map((item, index) => <li key={item.id}>
            <span title={item.text}>{item.text}</span>
            <button className="icon-button" type="button" disabled={submitting || !connected}
              aria-label={t('conversations.removeQueued', { value0: index + 1 })}
              onClick={() => void runAction(() => requestJson(`${url}/queue?id=${item.id}`, { method: 'DELETE' }))}>
              <X size={16} aria-hidden="true" />
            </button>
          </li>)}
        </ol>
      </section>}
      {!!clips.length && model && !supportsImages && <p className="model-notice" role="status">{t('models.noImages')}</p>}
      <div className="composer">
        <ComposerReferences reading={reading} secondaryReading={secondaryReading} onOpenReading={onOpenReading} onClearReading={onClearReading}
          quotes={quotes} onQuotesChange={onQuotesChange} clips={clips} onClipsChange={onClipsChange} />
        {skills.length > 0 && <div className="composer-skills" id={skillListId} role="listbox" aria-label={t('conversations.skills')}>
          {skills.map((skill, index) => (
            <button key={skill.name} type="button" role="option" id={`${skillListId}-${index}`}
              aria-selected={index === skillIndex} onClick={() => chooseSkill(skill)}>
              <code>{skillCommandPrefix}{skill.name}</code>
              <span>{skill.description}</span>
            </button>
          ))}
        </div>}
        <div className="composer-entry" hidden={dictating && !text && !running}>
          <div className="composer-field" data-value={text}>
            <textarea rows={1}
              ref={textarea}
              aria-label={t('conversations.message')}
              placeholder={t('conversations.writeMessage')}
              aria-autocomplete="list"
              aria-controls={skills.length ? skillListId : undefined}
              aria-activedescendant={skills.length && skillIndex !== null ? `${skillListId}-${skillIndex}` : undefined}
              value={text}
              onChange={(event) => changeText(event.target.value)}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (skills.length && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey) {
                  if (event.key === 'Escape') {
                    event.preventDefault();
                    setDismissedSkills(true);
                    setSkillIndex(null);
                    return;
                  }
                  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                    event.preventDefault();
                    const down = event.key === 'ArrowDown';
                    const next = skillIndex === null ? (down ? 0 : skills.length - 1)
                      : (skillIndex + (down ? 1 : -1) + skills.length) % skills.length;
                    setSkillIndex(next);
                    return;
                  }
                  const exact = skills.some(skill => skillInput === `${skillCommandPrefix}${skill.name}`);
                  if (event.key === 'Tab' || (event.key === 'Enter' && (skillIndex !== null || !exact))) {
                    event.preventDefault();
                    chooseSkill(skills[skillIndex ?? 0]);
                    return;
                  }
                }
                if (event.key !== 'Enter' || event.shiftKey || event.altKey) return;
                const modifier = event.ctrlKey || event.metaKey;
                const sendOnEnter = sendShortcut === 'enter' ||
                  (sendShortcut === 'auto' && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
                if (modifier || sendOnEnter) {
                  event.preventDefault();
                  send();
                }
              }}
              maxLength={100000}
            />
          </div>
          {!dictating && modelControl}
          {!dictating && <button type="button" className="icon-button voice-button"
            aria-label={voiceLabel} title={voiceLabel} disabled={voiceSettingsLoading} onClick={startVoice}>
            {voiceSettingsLoading ? <LoaderCircle size={18} className="tool-spinner" aria-hidden="true" /> : <Mic size={19} aria-hidden="true" />}
          </button>}
          {running && (
            <button
              type="button"
              className="send-button stop"
              aria-label={t('conversations.stopAnswer')}
              title={t('conversations.stopAnswer')}
              disabled={submitting}
              onClick={() => void runAction(() => requestJson(`${url}/stop`, {
                method: 'POST',
                body: JSON.stringify({ id: run.id }),
              }))}
            >
              <Square size={14} fill="currentColor" aria-hidden="true" />
            </button>
          )}
          {!dictating && hasContent && <button
            type="button"
            className="send-button"
            aria-label={sendLabel}
            title={sendLabel}
            disabled={submitting || !canSend}
            onClick={send}
          >
            {running || queue.length ? <ListEnd size={19} aria-hidden="true" /> : <ArrowUp size={19} aria-hidden="true" />}
          </button>}
        </div>
        {dictating && <div className="dictation">
          <button type="button" className="icon-button voice-cancel" aria-label={t('speech.cancel')}
            title={t('speech.cancel')} onClick={voice.cancel}><X size={18} aria-hidden="true" /></button>
          <div className="dictation-status" role="status">
            {voice.state === 'recording' && !voice.connecting
              ? <span className="recording-dot" aria-hidden="true" />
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

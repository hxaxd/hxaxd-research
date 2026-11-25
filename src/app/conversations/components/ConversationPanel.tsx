'use client';

import '../conversations.css';


import { useCallback, useEffect, useState } from 'react';
import { z } from 'zod';

import type { ImageClip, ReadingContext } from '@/app/files/schema';
import { ModelSelector } from '@/app/models/components/ModelSelector';
import { thinkingLevelSchema, type ConfiguredModel, type ThinkingLevel } from '@/app/models/schema';

import type { AssistantQuote, Conversation, ConversationQuote, SendMessage } from '../schema';
import type { SkillCommand } from '../skill-command';
import { ConversationComposer } from './ConversationComposer';
import { ConversationMessages } from './ConversationMessages';
import { useConversationStream } from './use-conversation-stream';
import type { Delivery, useMessageDelivery } from './use-message-delivery';

export function ConversationPanel({
  workspaceId,
  conversation,
  delivery,
  skillCommands,
  models,
  model,
  onModelChange,
  text, onTextChange, onClearReading,
  reading,
  clips,
  onClipsChange,
  quotes,
  onQuotesChange,
  onQuote,
  onOpenDocument,
}: {
  workspaceId: string;
  conversation: Conversation;
  delivery: ReturnType<typeof useMessageDelivery>;
  skillCommands: SkillCommand[];
  models: ConfiguredModel[];
  model: string;
  onModelChange: (id: string) => void;
  text: string;
  onTextChange: (text: string) => void;
  onClearReading: () => void;
  reading: ReadingContext | null;
  clips: ImageClip[];
  onClipsChange: (clips: ImageClip[]) => void;
  quotes: ConversationQuote[];
  onQuotesChange: (quotes: ConversationQuote[]) => void;
  onQuote: (quote: AssistantQuote) => Promise<void>;
  onOpenDocument: (target: ReadingContext) => void;
}) {
  const [preferences, setPreferences] = useState<Record<string, ThinkingLevel>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const value: unknown = JSON.parse(localStorage.getItem('research-thinking-levels') ?? '{}');
      return z.record(z.string(), thinkingLevelSchema).catch({}).parse(value);
    } catch (error) {
      if (error instanceof SyntaxError) return {};
      throw error;
    }
  });
  const selectedModel = models.find(item => item.id === model);
  const levels = selectedModel?.thinkingLevels ?? [];
  const thinking = levels.includes(preferences[model]) ? preferences[model] : levels.includes('medium') ? 'medium' : levels[0];
  const url = `/api/workspaces/${workspaceId}/conversations/${conversation.id}`;
  const { snapshot, connected, error } = useConversationStream(url);
  const { observe, stop, retry, dismiss } = delivery;
  const outgoing = delivery.byUrl[url];
  useEffect(() => {
    if (snapshot && outgoing?.length) observe(url, outgoing, snapshot);
  }, [snapshot, observe, outgoing, url]);
  const readingPath = reading?.path;
  const stopDelivery = useCallback((input: SendMessage) => stop(url, input), [stop, url]);
  const retryDelivery = useCallback((item: Delivery) => {
    if (item.missingReading && readingPath === item.input.reading?.path) onClearReading();
    retry(url, item);
  }, [readingPath, onClearReading, retry, url]);
  const dismissDelivery = useCallback((id: string) => dismiss(url, id), [dismiss, url]);
  const running = snapshot?.run?.status === 'accepted' || snapshot?.run?.status === 'running';
  return (
    <>
      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
      <div className="conversation-history">
        <ConversationMessages snapshot={snapshot} outgoing={outgoing} workspaceId={workspaceId}
          onStopDelivery={stopDelivery}
          onRetryDelivery={retryDelivery}
          onDismissDelivery={dismissDelivery}
          onOpenDocument={onOpenDocument} onQuote={onQuote} url={url} />
      </div>
      <ConversationComposer
        url={url}
        skillCommands={skillCommands}
        model={model}
        thinkingLevel={thinking}
        run={snapshot?.run ?? null}
        queue={snapshot?.queue ?? []}
        text={text} onTextChange={onTextChange} onClearReading={onClearReading}
        onOpenReading={() => { if (reading) onOpenDocument(reading); }}
        reading={reading}
        connected={connected}
        delivering={outgoing?.some(item => item.status === 'sending' || item.status === 'retrying' || item.status === 'stopping') ?? false}
        onSend={input => delivery.send(url, input)}
        clips={clips}
        onClipsChange={onClipsChange}
        quotes={quotes}
        onQuotesChange={onQuotesChange}
        supportsImages={selectedModel?.input.includes('image') ?? false}
        modelControl={<ModelSelector models={models} model={model} onModelChange={onModelChange} thinking={thinking}
          connected={connected} disabled={running}
          onThinkingChange={value => {
            const next = { ...preferences, [model]: value };
            setPreferences(next);
            localStorage.setItem('research-thinking-levels', JSON.stringify(next));
          }} />}
      />
    </>
  );
}

'use client';

import { useTranslations } from 'use-intl';

import { useEffect, useState } from 'react';

import { requestJson } from '@/shared/http/request-json';

import { conversationEventSchema, type ConversationEvent, type ConversationSnapshot } from '../schema';

export function useConversationStream(url: string) {
  const t = useTranslations();
  const [snapshot, setSnapshot] = useState<ConversationSnapshot | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let fallback: AbortController | undefined;
    let recovering = false;
    function connect() {
      let current: ConversationSnapshot | undefined;
      const connection = new EventSource(`${url}/events`);
      function disconnect() {
        connection.close();
        fallback?.abort();
        setConnected(false);
      }
      connection.onopen = () => {
        current = undefined;
        fallback?.abort();
        setConnected(true);
        setError('');
      };
      connection.onmessage = (event) => {
        let next: ConversationEvent;
        try {
          next = conversationEventSchema.parse(JSON.parse(event.data));
        } catch {
          disconnect();
          setError(t('errors.conversationData'));
          return;
        }
        if (next.type === 'snapshot') current = next.snapshot;
        else {
          if (!current || current.revision !== next.from) {
            disconnect();
            if (recovering) setError(t('errors.conversationData'));
            else {
              recovering = true;
              stream = connect();
            }
            return;
          }
          current = { ...next.snapshot, messages: [...current.messages.slice(0, next.keep), ...next.snapshot.messages] };
          recovering = false;
        }
        fallback?.abort();
        setSnapshot(current);
      };
      connection.onerror = () => {
        setConnected(false);
        fallback?.abort();
        const controller = new AbortController();
        fallback = controller;
        void requestJson<ConversationSnapshot>(url, { signal: controller.signal })
          .then(value => {
            if (!controller.signal.aborted) setSnapshot(value);
          })
          .catch((error) => {
            if (!controller.signal.aborted) setError(error.message);
          });
      };
      return connection;
    }
    let stream = connect();
    return () => {
      fallback?.abort();
      stream.close();
    };
  }, [url, t]);
  return { snapshot, connected, error };
}

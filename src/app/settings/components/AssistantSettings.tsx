'use client';

import './AssistantSettings.css';

import { useParams } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { useTranslations } from 'use-intl';

import type { AssistantPrompt } from '@/app/settings/assistant-prompt';
import type { WorkspaceMemory } from '@/app/workspaces/memory';
import { requestJson } from '@/shared/http/request-json';

const promptUrl = '/api/settings/assistant-prompt';

export function AssistantSettings() {
  const { workspaceId } = useParams<{ workspaceId?: string }>();
  const t = useTranslations('settings');
  const [saved, setSaved] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [showSaved, setShowSaved] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    requestJson<AssistantPrompt>(promptUrl, { signal: controller.signal }).then(
      ({ prompt }) => {
        if (controller.signal.aborted) return;
        setSaved(prompt);
        setDraft(prompt);
      },
      (error: Error) => {
        if (!controller.signal.aborted) setError(error.message);
      },
    );
    return () => controller.abort();
  }, [loadAttempt]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { prompt } = await requestJson<AssistantPrompt>(promptUrl, {
        method: 'PUT',
        body: JSON.stringify({ prompt: draft }),
      });
      setSaved(prompt);
      setDraft(prompt);
      setShowSaved(true);
    } catch (error) {
      setError(error instanceof Error ? error.message : t('promptSaveFailed'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="assistant-settings" aria-labelledby="assistant-settings-title">
      <h3 id="assistant-settings-title">{t('assistant')}</h3>
      {saved === null ? (
        error ? (
          <div className="assistant-settings-actions">
            <p role="alert" className="error-message">{error}</p>
            <button className="button secondary" type="button" onClick={() => {
              setError('');
              setLoadAttempt(attempt => attempt + 1);
            }}>{t('promptRetry')}</button>
          </div>
        ) : <p role="status">{t('promptLoading')}</p>
      ) : (
        <form className="assistant-prompt-form" onSubmit={save}>
          <label className="field-label" htmlFor="assistant-prompt">{t('additionalSystemPrompt')}</label>
          <textarea id="assistant-prompt" rows={9} value={draft} disabled={saving} onChange={event => {
            setDraft(event.target.value);
            setShowSaved(false);
            setError('');
          }} />
          <div className="assistant-settings-actions">
            <button className="button primary" type="submit" disabled={saving || draft === saved}>
              {t(saving ? 'promptSaving' : 'promptSave')}
            </button>
            {error && <p role="alert" className="error-message">{error}</p>}
            {showSaved && <p role="status">{t('promptSaved')}</p>}
          </div>
        </form>
      )}
      {workspaceId && <MemorySettings key={workspaceId} workspaceId={workspaceId} />}
    </section>
  );
}

function MemorySettings({ workspaceId }: { workspaceId: string }) {
  const t = useTranslations('settings');
  const url = `/api/workspaces/${workspaceId}/memory`;
  const [data, setData] = useState<WorkspaceMemory | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void requestJson<WorkspaceMemory>(url, { signal }).then(result => {
      if (!signal.aborted) setData(result);
    }).catch((error: Error) => {
      if (!signal.aborted) setError(error.message);
    }).finally(() => {
      if (!signal.aborted) setBusy(false);
    });
    return () => controller.abort();
  }, [url, attempt]);

  async function clearMemory() {
    setBusy(true);
    setError('');
    try {
      setData(await requestJson<WorkspaceMemory>(url, { method: 'DELETE' }));
      setConfirm(false);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="memory-settings" aria-labelledby="memory-settings-title">
    <h3 id="memory-settings-title">{t('workspaceMemory')}</h3>
    {data?.memory ? <pre className="memory-preview" tabIndex={0} aria-labelledby="memory-settings-title">{data.memory}</pre>
      : data && <p>{t('noWorkspaceMemory')}</p>}
    {!data && busy && <p role="status">{t('promptLoading')}</p>}
    {error && <p role="alert" className="error-message">{error}</p>}
    <div className="assistant-settings-actions">
      <button type="button" className="button secondary" disabled={busy} onClick={() => {
        setBusy(true);
        setError('');
        setConfirm(false);
        setAttempt(value => value + 1);
      }}>{t('refresh')}</button>
      {confirm ? <>
        <span>{t('clearMemoryConfirm')}</span>
        <button type="button" className="button secondary" disabled={busy} onClick={() => setConfirm(false)}>{t('cancel')}</button>
        <button type="button" className="button secondary memory-clear" disabled={busy} onClick={() => void clearMemory()}>{t('clear')}</button>
      </> : <button type="button" className="button secondary" disabled={busy || !data?.updatedAt}
        onClick={() => setConfirm(true)}>{t('clear')}</button>}
    </div>
  </section>;
}

'use client';

import './SkillsSettings.css';

import { RefreshCw, Trash2 } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useTranslations } from 'use-intl';

import { skillsChangedEvent, skillsUrl, type SkillEntry, type SkillsSettingsData } from '@/app/settings/skills';
import { requestJson } from '@/shared/http/request-json';

export function SkillsSettings() {
  const { workspaceId } = useParams<{ workspaceId?: string }>();
  return <SkillList key={workspaceId} workspaceId={workspaceId} />;
}

function SkillList({ workspaceId }: { workspaceId?: string }) {
  const t = useTranslations('settings');
  const url = skillsUrl(workspaceId);
  const [skills, setSkills] = useState<SkillEntry[] | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(true);
  const [confirm, setConfirm] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void requestJson<SkillsSettingsData>(url, { signal }).then(result => {
      if (signal.aborted) return;
      setSkills(result.skills);
      if (attempt) window.dispatchEvent(new Event(skillsChangedEvent));
    }).catch((error: Error) => {
      if (!signal.aborted) setError(error.message);
    }).finally(() => {
      if (!signal.aborted) setBusy(false);
    });
    return () => controller.abort();
  }, [url, attempt]);

  async function update(skill: SkillEntry, enabled?: boolean) {
    setBusy(true);
    setError('');
    try {
      const result = enabled === undefined
        ? await requestJson<SkillsSettingsData>(`${url}${workspaceId ? '&' : '?'}id=${encodeURIComponent(skill.id)}`, { method: 'DELETE' })
        : await requestJson<SkillsSettingsData>(url, { method: 'PATCH', body: JSON.stringify({ id: skill.id, enabled, workspaceId }) });
      setSkills(result.skills);
      setConfirm(null);
      window.dispatchEvent(new Event(skillsChangedEvent));
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="skills-settings" aria-labelledby="skills-settings-title">
    <div className="skills-settings-heading">
      <h3 id="skills-settings-title">{t('skills')}</h3>
      <button type="button" className="icon-button" aria-label={t('refresh')} title={t('refresh')} disabled={busy} onClick={() => {
        setBusy(true);
        setError('');
        setConfirm(null);
        setAttempt(value => value + 1);
      }}><RefreshCw size={16} aria-hidden="true" /></button>
    </div>
    {error && <p role="alert" className="error-message">{error}</p>}
    {!skills && busy && <p role="status">{t('promptLoading')}</p>}
    {skills?.length === 0 && <p>{t('noSkills')}</p>}
    {!!skills?.length && <ul className="skills-list">
      {skills.map(skill => <li key={skill.id} className="skill-row">
        <div className="skill-text">
          <div className="skill-title"><strong>{skill.name}</strong><span className="skill-scope">{t(`skillScope.${skill.scope}`)}</span></div>
          <p>{skill.description}</p>
        </div>
        <div className="skill-actions">
          <label className="switch-control skill-toggle">
            <input type="checkbox" role="switch" aria-label={t('skillToggle', { name: skill.name, scope: t(`skillScope.${skill.scope}`) })}
              checked={skill.enabled} disabled={busy} onChange={event => void update(skill, event.target.checked)} />
            <span className="switch-track" aria-hidden="true" />
          </label>
          {skill.removable && <button type="button" className="icon-button danger" disabled={busy}
            aria-label={t('skillDelete', { name: skill.name })} title={t('skillDelete', { name: skill.name })}
            aria-expanded={confirm === skill.id} onClick={() => setConfirm(confirm === skill.id ? null : skill.id)}>
            <Trash2 size={16} aria-hidden="true" />
          </button>}
        </div>
        {confirm === skill.id && <div className="skill-confirm">
          <span>{t('skillDeleteConfirm', { name: skill.name })}</span>
          <button type="button" className="button secondary" disabled={busy} onClick={() => setConfirm(null)}>{t('cancel')}</button>
          <button type="button" className="button secondary skill-delete" disabled={busy} onClick={() => void update(skill)}>{t('delete')}</button>
        </div>}
      </li>)}
    </ul>}
  </section>;
}

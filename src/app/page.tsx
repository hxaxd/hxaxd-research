import { Layers2 } from 'lucide-react';
import '@/app/workspaces/workbench.css';
import Link from 'next/link';
import { startupCookie } from './settings/startup';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { localeCookie, resolveLocale, translator } from '@/shared/i18n/config.mjs';

import { CreateWorkspaceDialog } from '@/app/workspaces/CreateWorkspaceDialog';
import { listWorkspaces } from '@/app/workspaces/workspaces';
import { getAppRuntime } from '@/app/runtime';

import { SettingsButton, ThemeToggle } from './settings/components/SettingsDialog';
import './WorkbenchHeader.css';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export default async function Home() {
  const preferences = await cookies();
  const t = translator(resolveLocale(preferences.get(localeCookie)?.value));
  const issues: string[] = [];
  const workspaces = listWorkspaces(getAppRuntime().config.workspaceDir, issues);
  if (workspaces.length && preferences.get(startupCookie)?.value !== 'choose') {
    const last = preferences.get('research-last-workspace')?.value;
    const saved = last ?? '';
    const id = saved.split('?')[0].split('/')[2];
    if (
      saved.startsWith('/workspaces/') &&
      workspaces.some((workspace) => workspace.id === id)
    )
      redirect(saved);
    redirect(`/workspaces/${workspaces[0].id}`);
  }
  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-center header-identity">
          <span className="brand-mark" aria-hidden="true" />
          <span className="workspace-name">{t('app.name')}</span>
        </div>
        <ThemeToggle /><SettingsButton />
      </header>
      <main className="first-workspace">
        <div className="reader-empty">
          <div className="reader-mark" aria-hidden="true" />
          <h1>{t(workspaces.length ? 'settings.chooseWorkspace' : 'workspaces.createTopic')}</h1>
          {workspaces.length > 0 && <nav className="workspace-list" aria-label={t('commands.workspaces')}>
            {workspaces.map(workspace => <Link key={workspace.id} href={'/workspaces/' + workspace.id}>
              <Layers2 size={17} aria-hidden="true" /><span>{workspace.name}</span>
            </Link>)}
          </nav>}
          {issues.map(issue => <p key={issue} role="alert">{issue}</p>)}
          <CreateWorkspaceDialog />
        </div>
      </main>
    </div>
  );
}

'use client';

import { useTranslations } from 'use-intl';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { CreateWorkspaceDialog } from '@/app/workspaces/CreateWorkspaceDialog';
import type { Workspace } from '@/app/workspaces/schema';
import { requestJson } from '@/shared/http/request-json';
import { EntitySwitcher } from '@/shared/ui/EntitySwitcher';

export function WorkspaceSwitcher({ workspace, workspaces, onRenamed }: {
  workspace: Workspace;
  workspaces: Workspace[];
  onRenamed: (workspace: Workspace) => void;
}) {
  const t = useTranslations();
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const brand = <span className="brand-mark" aria-hidden="true" />;
  return <>
    <EntitySwitcher className="workspace-name" value={workspace.id}
      leading={brand}
      label={t('workspaces.switch')} nameLabel={t('workspaces.name')}
      items={workspaces.map(item => item.id === workspace.id ? workspace : item)}
      onSelect={id => router.push(`/workspaces/${id}`)}
      createLabel={t('workspaces.create')} onCreate={() => setCreating(true)}
      onSave={async name => {
        onRenamed(await requestJson<Workspace>(`/api/workspaces/${workspace.id}`, {
          method: 'PATCH', body: JSON.stringify({ name }),
        }));
      }} />
    {creating && <CreateWorkspaceDialog open onOpenChange={setCreating} />}
  </>;
}

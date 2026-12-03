import { notFound } from 'next/navigation';

import { listConversations } from '@/app/conversations/server/conversations';
import { listSkillCommands } from '@/app/conversations/server/skills';
import {
  getWorkspace,
  listWorkspaces,
} from '@/app/workspaces/workspaces';
import { getAppRuntime } from '@/app/runtime';
import { isApiError } from '@/shared/http/api-error';
import { idSchema } from '@/shared/schema';

import { readWorkbenchLocation } from './workbench-location';
import { Workbench } from './Workbench';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export default async function WorkspacePage({
  params,
  searchParams,
}: {
  params: Promise<{ workspaceId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { workspaceId } = await params;
  if (!idSchema.safeParse(workspaceId).success) notFound();
  const app = getAppRuntime();

  let workspace;
  try {
    workspace = getWorkspace(app.config.workspaceDir, workspaceId);
  } catch (error) {
    if (isApiError(error) && error.status === 404) notFound();
    throw error;
  }
  const conversations = await listConversations(
    app.config.workspaceDir,
    workspaceId,
  );
  const issues: string[] = [];
  const workspaces = listWorkspaces(app.config.workspaceDir, issues);
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === 'string') query.set(key, value);
  }
  const location = readWorkbenchLocation(query);
  return (
    <Workbench
      key={workspaceId}
      initialWorkspace={workspace}
      workspaces={workspaces}
      workspaceIssues={issues}
      initialConversations={conversations.map(item => ({ ...item, activity: app.sessions.activityFor(workspaceId, item.id) }))}
      initialSkillCommands={listSkillCommands(app.config, workspaceId)}
      initialLocation={location}
    />
  );
}

import { handleApiRequest, parseJsonInput } from '@/app/api/handle-request';
import { createWorkspaceSchema } from '@/app/workspaces/schema';
import {
  createWorkspace,
  listWorkspaces,
} from '@/app/workspaces/workspaces';
import { getAppRuntime } from '@/app/runtime';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET(request: Request) {
  return handleApiRequest(request, () =>
    listWorkspaces(getAppRuntime().config.workspaceDir),
  );
}

export function POST(request: Request) {
  return handleApiRequest(request, async () => {
    const app = getAppRuntime();
    return Response.json(
      createWorkspace(
        app.config.workspaceDir,
        parseJsonInput(createWorkspaceSchema, await request.text()),
      ),
      { status: 201 },
    );
  });
}

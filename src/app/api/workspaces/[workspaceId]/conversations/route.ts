import { handleApiRequest, parseJsonInput, validatedIds } from '@/app/api/handle-request';
import { createConversationSchema } from '@/app/conversations/schema';
import { getWorkspace } from '@/app/workspaces/workspaces';
import { getAppRuntime } from '@/app/runtime';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ workspaceId: string }> };

export function GET(request: Request, context: Context) {
  return handleApiRequest(request, async () => {
    const { workspaceId } = await validatedIds(context);
    const app = getAppRuntime();
    getWorkspace(app.config.workspaceDir, workspaceId);
    return app.sessions.list(workspaceId);
  });
}

export function POST(request: Request, context: Context) {
  return handleApiRequest(request, async () =>
    Response.json(
      getAppRuntime().sessions.create(
        (await validatedIds(context)).workspaceId,
        parseJsonInput(createConversationSchema, await request.text()),
      ),
      { status: 201 },
    ),
  );
}

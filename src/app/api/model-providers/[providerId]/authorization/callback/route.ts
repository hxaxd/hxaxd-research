import { handleApiRequest, parseJsonInput } from '@/app/api/handle-request';
import { authorizationCallbackSchema } from '@/app/models/schema';
import { getAppRuntime } from '@/app/runtime';

export const runtime = 'nodejs';

export function POST(request: Request, context: { params: Promise<{ providerId: string }> }) {
  return handleApiRequest(request, async () => {
    const { providerId } = await context.params;
    const { id, url } = parseJsonInput(authorizationCallbackSchema, await request.text());
    return getAppRuntime().models.oauth.submit(providerId, id, url);
  });
}

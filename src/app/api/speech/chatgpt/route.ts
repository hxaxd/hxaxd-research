import { handleApiRequest, parseJsonInput } from '@/app/api/handle-request';
import { speechChatgptSchema } from '@/app/models/schema';
import { getAppRuntime } from '@/app/runtime';

export const runtime = 'nodejs';

export function PATCH(request: Request) {
  return handleApiRequest(request, async () => {
    const { model } = parseJsonInput(speechChatgptSchema, await request.text());
    return getAppRuntime().models.setChatgptModel(model);
  });
}

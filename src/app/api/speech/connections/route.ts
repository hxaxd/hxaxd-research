import { handleApiRequest, parseJsonInput } from '@/app/api/handle-request';
import { speechConnectionInputSchema } from '@/app/models/schema';
import { getAppRuntime } from '@/app/runtime';

export const runtime = 'nodejs';

export function POST(request: Request) {
  return handleApiRequest(request, async () => {
    const input = parseJsonInput(speechConnectionInputSchema, await request.text());
    return getAppRuntime().models.createSpeech(input);
  });
}

import { handleApiRequest, parseJsonInput } from '@/app/api/handle-request';
import { speechRealtimeSchema } from '@/app/speech/schema';
import { getAppRuntime } from '@/app/runtime';

export const runtime = 'nodejs';

export function POST(request: Request) {
  return handleApiRequest(request, async () => {
    const { connectionId } = parseJsonInput(speechRealtimeSchema, await request.text());
    return getAppRuntime().speech.connect(connectionId, request.signal);
  });
}

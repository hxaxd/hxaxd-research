import { handleApiRequest } from '@/app/api/handle-request';
import { getAppRuntime } from '@/app/runtime';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET(request: Request) {
  const refresh = request.headers.get('cache-control')?.split(',').some(value => value.trim().toLowerCase() === 'no-cache');
  return handleApiRequest(request, () => getAppRuntime().models.list(request.signal, refresh));
}

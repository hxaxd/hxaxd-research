import { handleApiRequest, parseJsonInput } from '@/app/api/handle-request';
import { modelDiscoverySchema } from '@/app/models/schema';
import { discoverModels } from '@/app/models/server/connections';
import { getAppRuntime } from '@/app/runtime';

export const runtime = 'nodejs';

export function POST(request: Request) {
  return handleApiRequest(request, async () => {
    const app = getAppRuntime();
    return discoverModels(app.config, await app.models.getRuntime(), parseJsonInput(modelDiscoverySchema, await request.text()), request.signal);
  });
}

import { z } from 'zod';

export const workspaceMemorySchema = z.object({ memory: z.string(), updatedAt: z.iso.datetime().nullable() });
export type WorkspaceMemory = z.infer<typeof workspaceMemorySchema>;

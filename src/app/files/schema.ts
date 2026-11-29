import { z } from 'zod';

const relativePathSchema = z.string().max(2048);
export const fileListQuerySchema = z.object({
  path: relativePathSchema.default(''),
  view: z.enum(['files', 'papers']).default('files'),
  q: z.string().trim().max(200).default(''),
});
export const maxSearchResults = 200;
export const materialPathSchema = z.object({ path: relativePathSchema.min(1) });
export const createMaterialSchema = materialPathSchema.extend({
  kind: z.enum(['directory', 'file']).default('directory'),
  content: z.string().default(''),
});
export const directoryResultSchema = z.object({ path: relativePathSchema });
export const createMaterialResultSchema = z.union([
  directoryResultSchema.extend({ kind: z.literal('file'), mtimeMs: z.number() }),
  directoryResultSchema,
]);
export const saveTextSchema = materialPathSchema.extend({
  text: z.string(),
  expectedMtimeMs: z.number().optional(),
  force: z.boolean().optional(),
});
export const savedTextSchema = directoryResultSchema.extend({ size: z.number(), mtimeMs: z.number() });
export const moveMaterialSchema = materialPathSchema.extend({ to: relativePathSchema.min(1) });
export const importMetadataSchema = z.object({
  target: relativePathSchema.default(''),
  folderName: z.string().max(160).optional(),
  paper: z.boolean().optional(),
});
export const folderMarkerFile = 'research.json';
export const folderMarkerSchema = z.object({
  type: z.string().min(1).max(40),
  title: z.string().max(300).optional(),
  main: relativePathSchema.optional(),
});
export type FolderMarker = z.infer<typeof folderMarkerSchema>;
export const folderMarkerRequestSchema = z.object({
  path: relativePathSchema.min(1),
  type: z.enum(['paper']).nullable(),
});
export const fileEntrySchema = z.object({
  path: relativePathSchema,
  name: z.string(),
  kind: z.enum(['file', 'directory']),
  size: z.number(),
  modifiedAt: z.string(),
  /** The returned main path is relative to the workspace root. */
  marker: folderMarkerSchema.optional(),
});
export const readingContextSchema = z.object({
  path: relativePathSchema.min(1),
  page: z.number().int().positive().optional(),
  mode: z.enum(['source', 'preview']).optional(),
});
export const readerRequestSchema = readingContextSchema.extend({
  id: z.string(),
  conversationId: z.uuid(),
  pane: z.enum(['active', 'beside']).optional(),
});
export type PdfPageRequest = { path: string; page: number };
export type ReaderRequest = z.infer<typeof readerRequestSchema>;
export type ViewMode = 'source' | 'preview';
export const importResultSchema = z.object({
  path: relativePathSchema,
  files: z.number(),
  bytes: z.number(),
  main: relativePathSchema.optional(),
});
export const textFileSchema = z.object({
  path: z.string(),
  text: z.string(),
  offset: z.number(),
  truncated: z.boolean(),
  size: z.number(),
  mtimeMs: z.number(),
});
export type TextFile = z.infer<typeof textFileSchema>;
export type SavedText = z.infer<typeof savedTextSchema>;
export type FileEntry = z.infer<typeof fileEntrySchema>;
export type ReadingContext = z.infer<typeof readingContextSchema>;
export function sameReading(first: ReadingContext | null, second: ReadingContext | null) {
  return first?.path === second?.path && first?.page === second?.page && first?.mode === second?.mode;
}
export const maxQuoteLength = 10000;
export const quoteTextSchema = z.string().trim().min(1).max(maxQuoteLength);
export const textQuoteSchema = readingContextSchema.extend({ text: quoteTextSchema });
export type TextQuote = z.infer<typeof textQuoteSchema>;
export const maxFileAttachments = 8;
export const fileAttachmentsSchema = z.array(relativePathSchema.min(1)).max(maxFileAttachments);
export const maxImageClips = 6;
export const maxImageClipBytes = 6 * 1024 * 1024;
export const imageClipMimeTypeSchema = z.enum(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
export const imageClipSchema = z.object({
  path: relativePathSchema.min(1).optional(),
  name: z.string().trim().min(1).max(260).optional(),
  page: z.number().int().positive().optional(),
  mimeType: imageClipMimeTypeSchema.default('image/png'),
  data: z.string().min(1).max(maxImageClipBytes / 3 * 4).regex(/^[A-Za-z0-9+/]+={0,2}$/),
}).refine(clip => Boolean(clip.path || clip.name), { path: ['name'] });
export type ImageClip = z.input<typeof imageClipSchema>;
export type ImportResult = z.infer<typeof importResultSchema>;
export const fileChangeSchema = z.object({ paths: z.array(relativePathSchema) });

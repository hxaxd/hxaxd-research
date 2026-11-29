import { z } from 'zod';

const relativePathSchema = z.string().max(2048);
export const fileListQuerySchema = z.object({
  path: relativePathSchema.default(''),
  view: z.enum(['files', 'papers']).default('files'),
  q: z.string().trim().max(200).default(''),
});
export const maxSearchResults = 200;
export const createDirectorySchema = z.object({ path: relativePathSchema.min(1) });
export const directoryResultSchema = z.object({ path: relativePathSchema });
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
});
export type FileEntry = z.infer<typeof fileEntrySchema>;
export type ReadingContext = z.infer<typeof readingContextSchema>;
export function sameReading(first: ReadingContext | null, second: ReadingContext | null) {
  return first?.path === second?.path && first?.page === second?.page && first?.mode === second?.mode;
}
export const maxQuoteLength = 10000;
export const quoteTextSchema = z.string().trim().min(1).max(maxQuoteLength);
export const textQuoteSchema = readingContextSchema.extend({ text: quoteTextSchema });
export type TextQuote = z.infer<typeof textQuoteSchema>;
export const maxImageClips = 6;
export const imageClipSchema = z.object({
  path: relativePathSchema.min(1),
  page: z.number().int().positive().optional(),
  data: z.string().min(1).max(8 * 1024 * 1024).regex(/^[A-Za-z0-9+/]+={0,2}$/),
});
export type ImageClip = z.infer<typeof imageClipSchema>;
export type ImportResult = z.infer<typeof importResultSchema>;
export const fileChangeSchema = z.object({ paths: z.array(relativePathSchema) });

import { FileCode2, FileImage, FileJson2, FileSpreadsheet, FileText, Globe } from 'lucide-react';

const codeExtensions = new Set(['py', 'ts', 'tsx', 'js', 'jsx', 'r', 'jl', 'sh', 'css', 'tex', 'bib', 'c', 'cpp', 'h', 'rs', 'go', 'java']);
const dataExtensions = new Set(['csv', 'tsv', 'xlsx', 'xls', 'parquet']);
const configExtensions = new Set(['json', 'jsonc', 'yaml', 'yml', 'toml', 'xml']);
const imageExtensions = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif']);
const webExtensions = new Set(['html', 'htm']);

export function FileTypeIcon({ name, size = 15, className }: { name: string; size?: number; className?: string }) {
  const dot = name.lastIndexOf('.');
  const extension = dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
  if (codeExtensions.has(extension)) return <FileCode2 size={size} className={className} aria-hidden="true" />;
  if (dataExtensions.has(extension)) return <FileSpreadsheet size={size} className={className} aria-hidden="true" />;
  if (configExtensions.has(extension)) return <FileJson2 size={size} className={className} aria-hidden="true" />;
  if (imageExtensions.has(extension)) return <FileImage size={size} className={className} aria-hidden="true" />;
  if (webExtensions.has(extension)) return <Globe size={size} className={className} aria-hidden="true" />;
  return <FileText size={size} className={className} aria-hidden="true" />;
}

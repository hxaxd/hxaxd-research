import { readdir } from 'node:fs/promises';
import path from 'node:path';

export function isPdfPath(path: string) {
  return /\.pdf$/i.test(path);
}

export function selectMainPdf(paths: string[]): string | undefined {
  return paths.toSorted((a, b) =>
    a.split('/').length - b.split('/').length || a.localeCompare(b, 'en', { numeric: true }),
  )[0];
}

export async function findMainPdf(root: string, signal: AbortSignal) {
  let directories = [''];
  while (directories.length) {
    const children: string[] = [];
    const pdfs: string[] = [];
    for (const directory of directories) {
      signal.throwIfAborted();
      for (const entry of await readdir(path.join(root, directory), { withFileTypes: true })) {
        const relative = path.posix.join(directory, entry.name);
        if (entry.isFile() && isPdfPath(entry.name)) pdfs.push(relative);
        if (entry.isDirectory() && entry.name !== '.pi') children.push(relative);
      }
    }
    if (pdfs.length) return selectMainPdf(pdfs);
    directories = children;
  }
}

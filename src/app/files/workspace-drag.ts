import type { EditorGroupId } from '@/app/reader/editor-layout';
import type { FileEntry } from './schema';

const materialMime = 'application/x-hxaxd-material';
const tabMime = 'application/x-hxaxd-tab';
type Material = Pick<FileEntry, 'path' | 'kind'> & { main?: string };
export type WorkspaceDrag = { type: 'material'; item: Material } | { type: 'tab'; item: { group: EditorGroupId; path: string } };

// Native drag data is protected until drop. Keep the same-document source for hover eligibility.
let source: WorkspaceDrag | null = null;

export function startWorkspaceDrag(data: DataTransfer, value: WorkspaceDrag) {
  source = value;
  data.effectAllowed = value.type === 'tab' ? 'move' : 'copyMove';
  data.setData(value.type === 'tab' ? tabMime : materialMime, JSON.stringify(value.item));
  document.documentElement.dataset.workspaceDrag = value.type === 'tab' || materialDocument(value.item) ? 'editor' : 'tree';
  window.addEventListener('dragend', clear, true);
  window.addEventListener('drop', afterDrop, true);
}

function afterDrop() {
  const dropped = source;
  // Keep hover data alive until both React and native drop targets have handled the event.
  setTimeout(() => { if (source === dropped) clear(); }, 0);
}

function clear() {
  source = null;
  delete document.documentElement.dataset.workspaceDrag;
  window.removeEventListener('dragend', clear, true);
  window.removeEventListener('drop', afterDrop, true);
}

export function workspaceDrag(data: DataTransfer, dropping = false) {
  const value = source;
  if (!value || data.types.includes('Files')) return null;
  const mime = value.type === 'tab' ? tabMime : materialMime;
  if (!data.types.includes(mime) || (dropping && data.getData(mime) !== JSON.stringify(value.item))) return null;
  return value;
}

export function materialDocument(item: Material) {
  return (item.kind === 'file' ? item.path : item.main) || null;
}

export function parentDirectory(path: string) {
  const index = path.lastIndexOf('/');
  return index < 0 ? '' : path.slice(0, index);
}

export function materialDestination(drag: WorkspaceDrag | null, target: string) {
  if (drag?.type !== 'material') return null;
  const { path, kind } = drag.item;
  if (path === target || parentDirectory(path) === target || (kind === 'directory' && target.startsWith(`${path}/`))) return null;
  return [target, path.split('/').at(-1)].filter(Boolean).join('/');
}

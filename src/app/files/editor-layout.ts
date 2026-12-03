import { z } from 'zod';

import { readingContextSchema, sameReading, type ReadingContext } from './schema';
import { documentReading } from './workspace-link';

const groupId = z.enum(['primary', 'secondary']);
const groupSchema = z.object({ tabs: z.array(readingContextSchema), activePath: z.string().nullable() });
const layoutSchema = z.object({ primary: groupSchema, secondary: groupSchema, activeGroup: groupId, splitRatio: z.number() });

export type EditorGroupId = z.infer<typeof groupId>;
export type EditorTab = ReadingContext;
export type EditorGroup = z.infer<typeof groupSchema>;
export type EditorLayout = z.infer<typeof layoutSchema>;

const emptyGroup: EditorGroup = { tabs: [], activePath: null };
const emptyLayout: EditorLayout = { primary: emptyGroup, secondary: emptyGroup, activeGroup: 'primary', splitRatio: 0.5 };

export const otherGroup = (group: EditorGroupId): EditorGroupId => group === 'primary' ? 'secondary' : 'primary';
export const clampSplitRatio = (ratio: number) => Math.max(0.25, Math.min(0.75, ratio));

export function activeTab(layout: EditorLayout, group = layout.activeGroup) {
  return layout[group].tabs.find(tab => tab.path === layout[group].activePath) ?? null;
}

function normalize(layout: EditorLayout): EditorLayout {
  if (!layout.secondary.tabs.length) return { ...layout, activeGroup: 'primary' };
  if (!layout.primary.tabs.length) return { ...layout, primary: layout.secondary, secondary: emptyGroup, activeGroup: 'primary' };
  return layout;
}

export function openEditorTab(layout: EditorLayout, group: EditorGroupId, tab: EditorTab): EditorLayout {
  const { tabs } = layout[group];
  const existing = tabs.find(item => item.path === tab.path);
  const next = { ...(existing ?? documentReading(tab)), path: tab.path,
    ...(tab.mode !== undefined && { mode: tab.mode }), ...(tab.page !== undefined && { page: tab.page }) };
  return normalize({ ...layout, activeGroup: group, [group]: {
    tabs: existing ? tabs.map(item => item === existing ? next : item) : [...tabs, next], activePath: tab.path,
  } });
}

// The destination index is in the final strip, after removing the moving tab.
export function reorderEditorTab(layout: EditorLayout, group: EditorGroupId, fromPath: string, toIndex: number): EditorLayout {
  const state = layout[group];
  const from = state.tabs.findIndex(tab => tab.path === fromPath);
  const index = Math.max(0, Math.min(toIndex, state.tabs.length - 1));
  if (from < 0 || from === index) return layout;
  const tabs = [...state.tabs];
  tabs.splice(index, 0, ...tabs.splice(from, 1));
  return { ...layout, [group]: { ...state, tabs } };
}

export function moveEditorTab(layout: EditorLayout, fromGroup: EditorGroupId, path: string, toGroup: EditorGroupId, toIndex?: number): EditorLayout {
  const tab = layout[fromGroup].tabs.find(item => item.path === path);
  if (!tab) return layout;
  if (fromGroup === toGroup) return toIndex === undefined ? layout : reorderEditorTab(layout, fromGroup, path, toIndex);
  const destination = layout[toGroup].tabs;
  const existing = destination.findIndex(item => item.path === path);
  const tabs = destination.filter(item => item.path !== path);
  tabs.splice(Math.max(0, Math.min(toIndex ?? (existing < 0 ? tabs.length : existing), tabs.length)), 0, tab);
  // Populate the destination before closing so a lone primary tab can be promoted without losing its state.
  return closeEditorTab({ ...layout, activeGroup: toGroup, [toGroup]: { tabs, activePath: path } }, fromGroup, path);
}

export function focusEditorGroup(layout: EditorLayout, group: EditorGroupId): EditorLayout {
  return layout.activeGroup === group || !layout[group].tabs.length ? layout : { ...layout, activeGroup: group };
}

export function closeEditorTab(layout: EditorLayout, group: EditorGroupId, path: string): EditorLayout {
  const { tabs, activePath } = layout[group];
  const index = tabs.findIndex(tab => tab.path === path);
  if (index < 0) return layout;
  return normalize({ ...layout, [group]: {
    tabs: tabs.filter(tab => tab.path !== path),
    activePath: path === activePath ? (tabs[index + 1] ?? tabs[index - 1])?.path ?? null : activePath,
  } });
}

export function closeOtherEditorTabs(layout: EditorLayout, group: EditorGroupId, path: string): EditorLayout {
  const tab = layout[group].tabs.find(tab => tab.path === path);
  if (!tab || layout[group].tabs.length <= 1) return layout;
  return normalize({ ...layout, [group]: { tabs: [tab], activePath: path } });
}

export function closeEditorTabsToRight(layout: EditorLayout, group: EditorGroupId, path: string): EditorLayout {
  const { tabs, activePath } = layout[group];
  const index = tabs.findIndex(tab => tab.path === path);
  if (index < 0 || index === tabs.length - 1) return layout;
  const remaining = tabs.slice(0, index + 1);
  return normalize({ ...layout, [group]: { tabs: remaining,
    activePath: remaining.some(tab => tab.path === activePath) ? activePath : path } });
}

export function closeAllEditorTabs(layout: EditorLayout, group: EditorGroupId): EditorLayout {
  if (!layout[group].tabs.length) return layout;
  return normalize({ ...layout, [group]: emptyGroup });
}

export function includesEditorPath(target: string, path: string) {
  return path === target || path.startsWith(`${target}/`);
}

export function renameEditorPath(layout: EditorLayout, from: string, to: string): EditorLayout {
  const rename = (path: string) => includesEditorPath(from, path) ? `${to}${path.slice(from.length)}` : path;
  const update = (group: EditorGroup): EditorGroup => {
    const tabs = new Map<string, EditorTab>();
    for (const tab of group.tabs) {
      const path = rename(tab.path);
      if (path !== tab.path || !tabs.has(path)) tabs.set(path, path === tab.path ? tab : { ...tab, path });
    }
    return { tabs: [...tabs.values()], activePath: group.activePath && rename(group.activePath) };
  };
  return { ...layout, primary: update(layout.primary), secondary: update(layout.secondary) };
}

export function removeEditorPath(layout: EditorLayout, target: string): EditorLayout {
  const update = (group: EditorGroup): EditorGroup => {
    const keep = (tab: EditorTab) => !includesEditorPath(target, tab.path);
    const index = group.tabs.findIndex(tab => tab.path === group.activePath);
    const activePath = group.activePath && includesEditorPath(target, group.activePath)
      ? (group.tabs.slice(index + 1).find(keep) ?? group.tabs.slice(0, index).findLast(keep))?.path ?? null
      : group.activePath;
    return { tabs: group.tabs.filter(keep), activePath };
  };
  return normalize({ ...layout, primary: update(layout.primary), secondary: update(layout.secondary) });
}

export function closeEditorSplit(layout: EditorLayout): EditorLayout {
  // Keep the other group's documents accessible as tabs when closing the split.
  const group = layout.activeGroup;
  const primary = layout[group];
  const tabs = [...primary.tabs, ...layout[otherGroup(group)].tabs.filter(tab => !primary.tabs.some(item => item.path === tab.path))];
  return { ...layout, primary: { ...primary, tabs }, secondary: emptyGroup, activeGroup: 'primary' };
}

export function updateEditorPage(layout: EditorLayout, group: EditorGroupId, path: string, page: number): EditorLayout {
  const tab = activeTab(layout, group);
  if (tab?.path !== path || tab.page === page) return layout;
  return { ...layout, [group]: { ...layout[group], tabs: layout[group].tabs.map(item => item === tab ? { ...tab, page } : item) } };
}

function storedGroup(group: EditorGroup): EditorGroup {
  const tabs = Array.from(new Map(group.tabs.map(tab => [tab.path, tab])).values());
  return { tabs, activePath: tabs.some(tab => tab.path === group.activePath) ? group.activePath : tabs[0]?.path ?? null };
}

export function loadEditorLayout(workspaceId: string, reading: ReadingContext | null, fromHistory: unknown): EditorLayout {
  let layout = emptyLayout;
  try {
    const saved = layoutSchema.parse(JSON.parse(localStorage.getItem(`research-editor-layout:${workspaceId}`) ?? 'null'));
    layout = normalize({ ...saved, primary: storedGroup(saved.primary), secondary: storedGroup(saved.secondary), splitRatio: clampSplitRatio(saved.splitRatio) });
  } catch { /* A missing, invalid or inaccessible layout falls back to a single pane. */ }
  if (!reading) return layout;
  // Reloading an entry written by this workbench must not duplicate its focused right tab on the left.
  const group = groupId.safeParse(fromHistory);
  if (group.success && sameReading(activeTab(layout, group.data), reading)) return focusEditorGroup(layout, group.data);
  return openEditorTab(layout, 'primary', reading);
}

export function saveEditorLayout(workspaceId: string, layout: EditorLayout) {
  try { localStorage.setItem(`research-editor-layout:${workspaceId}`, JSON.stringify(layout)); } catch {}
}

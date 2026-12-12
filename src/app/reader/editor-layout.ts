import { z } from 'zod';

import { readingContextSchema, sameReading, type ReadingContext } from '@/app/files/schema';
import { parsePreference, readPreference, rememberPreference } from '@/app/settings/browser-preferences';
import { documentReading } from './workspace-link';

export const editorGroups = ['primary', 'secondary'] as const;
const groupId = z.enum(editorGroups);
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
  const next = documentReading({ ...existing, ...tab });
  return normalize({ ...layout, activeGroup: group, [group]: {
    tabs: existing ? tabs.map(item => item === existing ? next : item) : [...tabs, next], activePath: tab.path,
  } });
}

// The destination index is in the final strip, after removing the moving tab.
function reorderEditorTab(layout: EditorLayout, group: EditorGroupId, fromPath: string, toIndex: number): EditorLayout {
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
  return closeEditorTabs({ ...layout, activeGroup: toGroup, [toGroup]: { tabs, activePath: path } }, fromGroup, path, 'one');
}

export function focusEditorGroup(layout: EditorLayout, group: EditorGroupId): EditorLayout {
  return layout.activeGroup === group || !layout[group].tabs.length ? layout : { ...layout, activeGroup: group };
}

export type CloseTabs = 'one' | 'others' | 'right' | 'all';

export function closeEditorTabs(layout: EditorLayout, group: EditorGroupId, path: string, action: CloseTabs) {
  const { tabs, activePath } = layout[group];
  const index = tabs.findIndex(tab => tab.path === path);
  if (index < 0) throw new Error(`Unknown tab: ${path}`);
  const remaining = action === 'one' ? tabs.filter(tab => tab.path !== path)
    : action === 'others' ? [tabs[index]]
    : action === 'right' ? tabs.slice(0, index + 1) : [];
  const next = remaining.some(tab => tab.path === activePath) ? activePath
    : action === 'one' ? (remaining[index] ?? remaining.at(-1))?.path ?? null
    : action === 'all' ? null : path;
  return normalize({ ...layout, [group]: { tabs: remaining, activePath: next } });
}

export function departingEditors(before: EditorLayout, after: EditorLayout) {
  return editorGroups.filter(id => before[id].activePath !== after[id].activePath ||
    (id === 'primary' && after.primary === before.secondary && before.secondary.tabs.length > 0));
}

export function includesEditorPath(target: string, path: string) {
  return path === target || path.startsWith(`${target}/`);
}

export function renamedPath(path: string, from: string, to: string) {
  return includesEditorPath(from, path) ? to + path.slice(from.length) : path;
}

export function renameEditorPath(layout: EditorLayout, from: string, to: string): EditorLayout {
  const rename = (path: string) => renamedPath(path, from, to);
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
    if (group.tabs.every(keep)) return group;
    const index = group.tabs.findIndex(tab => tab.path === group.activePath);
    const activePath = group.activePath && includesEditorPath(target, group.activePath)
      ? (group.tabs.slice(index + 1).find(keep) ?? group.tabs.slice(0, index).findLast(keep))?.path ?? null
      : group.activePath;
    return { tabs: group.tabs.filter(keep), activePath };
  };
  return normalize({ ...layout, primary: update(layout.primary), secondary: update(layout.secondary) });
}

export function closeEditorSplit(layout: EditorLayout): EditorLayout {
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
  const saved = layoutSchema.safeParse(parsePreference(readPreference(`research-editor-layout:${workspaceId}`))).data;
  const layout = saved ? normalize({
    primary: storedGroup(saved.primary), secondary: storedGroup(saved.secondary),
    activeGroup: saved.activeGroup, splitRatio: clampSplitRatio(saved.splitRatio),
  }) : emptyLayout;
  if (!reading) return layout;
  const group = groupId.safeParse(fromHistory);
  if (group.success && sameReading(activeTab(layout, group.data), reading)) return focusEditorGroup(layout, group.data);
  return openEditorTab(layout, 'primary', reading);
}

export function saveEditorLayout(workspaceId: string, layout: EditorLayout) {
  rememberPreference(`research-editor-layout:${workspaceId}`, JSON.stringify(layout));
}

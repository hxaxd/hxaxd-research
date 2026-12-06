'use client';

import '../../WorkbenchHeader.css';
import '../workbench.css';
import '@/app/conversations/conversations.css';

import { clsx } from 'clsx';
import { MessageSquare } from 'lucide-react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'use-intl';

import { FloatingVoiceAssistant } from '@/app/conversations/components/composer/FloatingVoiceAssistant';
import { ConversationPanel } from '@/app/conversations/components/ConversationPanel';
import { CreateConversationDialog } from '@/app/conversations/components/CreateConversationDialog';
import { TaskListView } from '@/app/conversations/components/TaskListView';
import { TaskActiveStrip } from '@/app/conversations/components/TaskStatusBar';
import { summarizeTasks, taskStatus, TaskStatusDot } from '@/app/conversations/components/TaskStatusDot';
import { useMessageDelivery } from '@/app/conversations/components/use-message-delivery';
import type { Conversation } from '@/app/conversations/schema';
import type { SkillCommand } from '@/app/conversations/skill-command';
import type { RevealRequest } from '@/app/files/components/browser/use-tree-row';
import type { PlaceEditorTab } from '@/app/files/components/editor/use-editor-drop';
import { FileBrowser, type FileBrowserAction } from '@/app/files/components/browser/FileBrowser';
import { EditorDivider, splitColumns } from '@/app/files/components/editor/EditorDivider';
import { EditorPane } from '@/app/files/components/editor/EditorPane';
import { FilePreviewHeader } from '@/app/files/components/editor/FilePreview';
import { activeTab, otherGroup } from '@/app/files/editor-layout';
import { sameReading } from '@/app/files/schema';
import { CommandPalette } from '@/app/workspaces/CommandPalette';
import type { Workspace } from '@/app/workspaces/schema';
import { ShortcutHelpDialog } from '@/app/workspaces/ShortcutHelpDialog';
import { WorkspaceSwitcher } from '@/app/workspaces/WorkspaceSwitcher';
import { EntitySwitcher } from '@/shared/ui/EntitySwitcher';

import { useWorkbenchViewport, type Viewport } from '../WorkbenchViewport';
import { ConversationActions, ConversationHeader, MaterialsHeader, PanelToggle, TaskHeaderControls } from './desktop/PanelHeaders';
import { useDesktopPanels } from './desktop/use-desktop-panels';
import Loading from './loading';
import { MobileHeader } from './mobile/MobileHeader';
import { useEditorActions } from './use-editor-actions';
import { useEditorLayout } from './use-editor-layout';
import { useReaderViewport } from './use-reader-viewport';
import { useWorkspaceConversations } from './use-workspace-conversations';
import { useWorkspaceFiles } from './use-workspace-files';
import { useWorkspaceModels } from './use-workspace-models';
import { useWorkspaceSkillCommands } from './use-workspace-skill-commands';
import { useWorkbenchWindow } from './use-workbench-window';
import type { readWorkbenchLocation, Pane } from './workbench-location';

type WorkbenchProps = {
  initialWorkspace: Workspace;
  workspaces: Workspace[];
  workspaceIssues: string[];
  initialConversations: Conversation[];
  initialSkillCommands: SkillCommand[];
  initialLocation: ReturnType<typeof readWorkbenchLocation>;
};

export function Workbench(props: WorkbenchProps) {
  const viewport = useWorkbenchViewport();
  return viewport ? <WorkbenchContent {...props} {...viewport} /> : <Loading />;
}

function WorkbenchContent({
  width, compact, initialWorkspace, workspaces, workspaceIssues, initialConversations, initialSkillCommands, initialLocation,
}: WorkbenchProps & Viewport) {
  const t = useTranslations();
  const workspaceId = initialWorkspace.id;
  const [workspace, setWorkspace] = useState(initialWorkspace);
  const { skillCommands, refreshSkills } = useWorkspaceSkillCommands(workspaceId, initialSkillCommands);

  const editor = useEditorLayout(workspaceId, initialLocation.reading, initialLocation.pane);
  const { editors, pageRequests, navigate: navigateEditor, restore } = editor;
  const reading = activeTab(editors);
  const file = reading?.path ?? null;
  const comparison = activeTab(editors, otherGroup(editors.activeGroup));
  const secondaryReading = sameReading(reading, comparison) ? null : comparison;
  const split = editors.secondary.tabs.length > 0;
  const { readerRef, sideBySide, stacked, deferReaderResize } = useReaderViewport({ split, compact, file, comparison: comparison?.path });
  const firstReader = stacked ? editors.activeGroup : 'primary';
  const lastReader = sideBySide ? 'secondary' : firstReader;
  const [papersOnly, setPapersOnly] = useState(false);
  const [fileAction, setFileAction] = useState<FileBrowserAction | null>(null);
  const [creatingConversation, setCreatingConversation] = useState(false);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [readerTools, setReaderTools] = useState<HTMLElement | null>(null);
  const workbenchRef = useRef<HTMLElement>(null);
  const [pane, setPane] = useState(initialLocation.pane);
  const layout = useDesktopPanels(workbenchRef, compact ? null : width);
  const { setOpen } = layout;
  const materialsOpen = compact ? pane === 'materials' : layout.panels.materials.open;
  const conversationOpen = compact ? pane === 'conversation' : layout.panels.conversation.open;

  const navigate = useCallback((next: Pane) => {
    navigateEditor(next);
    setPane(next);
  }, [navigateEditor]);
  const reveal = useCallback((side: 'conversation' | 'materials') => {
    if (compact) navigate(side);
    else setOpen(side, true);
  }, [compact, navigate, setOpen]);
  const [revealRequest, setRevealRequest] = useState<RevealRequest | null>(null);
  const revealInTree = (path: string) => {
    reveal('materials');
    setRevealRequest(previous => ({ path, id: (previous?.id ?? 0) + 1 }));
  };
  const { conversations, conversationId, currentConversation, selectConversation, activateConversation,
    addConversation, renameConversation, deleteConversation, stopConversation, onConversationEvent, unreadIds,
    referenceConversation, drafts, attachQuote, attachImage, attachFile } = useWorkspaceConversations({
    workspaceId, initialConversations, initialConversationId: initialLocation.conversation, workbenchRef, reveal, conversationVisible: conversationOpen,
  });
  const otherTasks = conversations.filter(task => task.id !== conversationId);
  const workspaceStatus = summarizeTasks(conversations, unreadIds);
  const otherStatus = summarizeTasks(otherTasks, unreadIds);
  const delivery = useMessageDelivery();
  const { guard, allowLeave, editRefs, unsavedDialog, openDocument, openBeside, openFileBeside, openFile, openTab, reopenTab,
    closeTab, closeOtherTabs, closeTabsToRight, closeAllTabs, clearReading, collapseSplit, allowMutation } = useEditorActions(editor, navigate, setPane);
  const placeTab: PlaceEditorTab = (from, path, to, index, splitRight) => {
    if (from === to) { if (index !== undefined) editor.reorder(from, path, index); return; }
    const source = editors[from];
    const tab = source.tabs.find(item => item.path === path);
    if (!tab) return;
    // A lone tab cannot leave its group empty and still form a split; open it beside instead.
    if (splitRight && source.tabs.length === 1) { openDocument(tab, to); return; }
    guard([...(source.activePath === path ? [from] : []),
      ...(editors[to].activePath !== path || (from === 'primary' && source.tabs.length === 1) ? [to] : [])],
    () => editor.moveTab(from, path, to, index));
  };
  const { fileLists, fileRevisions, fileError, refreshFiles, reloadFile } = useWorkspaceFiles({
    workspaceId, editors, onWorkspaceChange: setWorkspace, onConversationEvent, onReaderRequest: request => {
      if (request.conversationId === conversationId) openDocument(request, request.pane);
    },
  });
  const { models, model, modelError, modelIssues, thinking, selectModel, selectThinking } = useWorkspaceModels();
  const browseFiles = useCallback(() => {
    reveal('materials');
    requestAnimationFrame(() => workbenchRef.current?.querySelector<HTMLInputElement>('.file-search input')?.focus());
  }, [reveal]);
  const toggleMaterials = useCallback(() => {
    if (compact) navigate(materialsOpen ? 'reader' : 'materials');
    else setOpen('materials', !materialsOpen);
  }, [compact, navigate, setOpen, materialsOpen]);
  const toggleConversation = useCallback(() => {
    if (compact) navigate(conversationOpen ? 'reader' : 'conversation');
    else setOpen('conversation', !conversationOpen);
  }, [compact, navigate, setOpen, conversationOpen]);
  const createConversation = useCallback(() => setCreatingConversation(true), []);
  const focusComposer = () => {
    reveal('conversation');
    setTasksOpen(false);
    requestAnimationFrame(() => workbenchRef.current?.querySelector<HTMLElement>('.composer textarea, .chat-empty button')?.focus({ preventScroll: true }));
  };
  const switchSplit = () => {
    if (split) { editor.swapFocus(); navigate('reader'); }
    else if (reading) openBeside(reading);
  };
  const { commandsOpen, openCommands, closeCommands, shortcutsOpen, openShortcuts, closeShortcuts } = useWorkbenchWindow({
    workspaceId, editors, pane, conversationId, conversations, restore, setPane, activateConversation, allowLeave,
    shortcuts: {
      toggleMaterials, toggleConversation, focusComposer, focusMaterials: browseFiles,
      toggleTasks: () => { reveal('conversation'); setTasksOpen(open => !open); },
      split: reading ? switchSplit : undefined, closeSplit: split ? collapseSplit : undefined,
      zen: compact ? undefined : layout.toggleZen,
      closeTab: file ? () => closeTab(editors.activeGroup, file) : undefined,
      reopenTab: editor.hasClosedTabs ? reopenTab : undefined,
    },
    onNumberedTab: index => { const tab = editors[editors.activeGroup].tabs[index]; if (tab) openTab(tab.path, editors.activeGroup); },
  });
  const workspaceSwitcher = useMemo(() => <WorkspaceSwitcher workspace={workspace} workspaces={workspaces} onRenamed={setWorkspace} />,
    [workspace, workspaces]);
  const openTask = (id: string) => { selectConversation(id); setTasksOpen(false); };
  const taskHeader = <TaskHeaderControls {...otherStatus} open={tasksOpen} onToggle={() => setTasksOpen(!tasksOpen)} onCreate={createConversation}>
    <EntitySwitcher key={conversationId} className="conversation-name" value={conversationId ?? ''}
      label={t('conversations.switch')} nameLabel={t('conversations.name')} items={conversations} onSelect={openTask}
      itemStatus={id => { const task = conversations.find(item => item.id === id)!; const status = taskStatus(task, unreadIds); return status !== 'idle' && <TaskStatusDot status={status} />; }}
      createLabel={t('conversations.create')} onCreate={createConversation} onSave={name => renameConversation(conversationId!, name)}
      onDelete={deleteConversation} deleteActionLabel={t('conversations.delete')} deleteLabel={name => t('conversations.deleteNamed', { name })} />
  </TaskHeaderControls>;
  const readerHeader = <FilePreviewHeader workspaceId={workspaceId} path={file} mode={reading?.mode ?? 'preview'}
    onModeChange={mode => { if (file) editor.setMode(editors.activeGroup, file, mode); }}
    onReload={() => { if (file) reloadFile(file); }} toolbarRef={setReaderTools}
    onOpenBeside={() => { if (reading) openBeside(reading); }} onCloseSplit={split ? collapseSplit : undefined} />;

  return (
    <div className={clsx('app-shell workspace-shell', compact ? 'mobile-workbench' : 'desktop-workbench')}
      style={compact ? undefined : layout.style} data-materials-open={materialsOpen} data-conversation-open={conversationOpen}
      data-compact-pane={compact ? pane : undefined}>
      {compact && <MobileHeader pane={pane} navigate={navigate} workspace={workspaceSwitcher} reader={readerHeader} conversation={taskHeader} {...workspaceStatus} />}
      {unsavedDialog}
      {commandsOpen && <CommandPalette onDismiss={closeCommands} workspaceId={workspaceId} workspaces={workspaces}
        revision={fileLists.revision} recentFiles={editor.recentFiles} editors={editors} conversations={conversations} unreadIds={unreadIds}
        onOpenFile={openFile} onOpenTab={openTab} onOpenTask={id => { openTask(id); reveal('conversation'); }} actions={{
          toggleMaterials, toggleConversation, focusComposer, newConversation: createConversation,
          openTasks: () => { reveal('conversation'); setTasksOpen(true); },
          split: switchSplit, closeSplit: collapseSplit, reopenTab, zen: layout.toggleZen,
          fileAction: kind => { reveal('materials'); setFileAction({ kind }); }, shortcuts: openShortcuts,
          compact, splitOpen: split, focusedReading: !!reading, hasClosedTabs: editor.hasClosedTabs, zenActive: layout.zen,
        }} />}
      {shortcutsOpen && <ShortcutHelpDialog onDismiss={closeShortcuts} />}
      {creatingConversation && <CreateConversationDialog workspaceId={workspaceId} onCreated={conversation => {
        addConversation(conversation);
        openTask(conversation.id);
        reveal('conversation');
      }} open onOpenChange={setCreatingConversation} />}
      <main ref={workbenchRef} style={compact ? undefined : layout.columns.main}
        className={clsx('workbench', !compact && layout.dragging && 'is-resizing')}>
        <aside className={clsx('materials-panel', layout.closing === 'materials' && 'collapse-pending')} id="materials-panel"
          tabIndex={-1} data-collapse-label={t('workspaces.collapseMaterials')} aria-label={t('files.materials')} data-open={materialsOpen}>
          <div className="panel-content" inert={!materialsOpen}>
            {!compact && materialsOpen && <MaterialsHeader onToggle={toggleMaterials}>{workspaceSwitcher}</MaterialsHeader>}
            {workspaceIssues.map(issue => <p key={issue} role="alert" className="error-message">{issue}</p>)}
            {fileError && <p className="error-message" role="alert">{fileError}</p>}
            <FileBrowser workspaceId={workspaceId} papersOnly={papersOnly} revisions={fileLists} activePath={file}
              onPapersOnlyChange={setPapersOnly} onOpenCommands={openCommands}
              onOpenFile={openFile} onOpenBeside={openFileBeside} compact={compact} onChanged={refreshFiles}
              onRenamed={editor.renamePath} onRemoved={editor.removePath} allowMutation={allowMutation}
              action={fileAction} onAction={setFileAction} onAttach={path => { setTasksOpen(false); void attachFile(path); }}
              revealRequest={revealRequest} visible={materialsOpen} />
          </div>
        </aside>
        {!compact && <div className="split-handle materials-handle" {...layout.separator('materials')} />}
        <section ref={readerRef} className="reader-panel" id="reader-panel" tabIndex={-1} aria-label={t('files.reader')}
          inert={compact && pane !== 'reader'} data-resize-mode={deferReaderResize ? 'deferred' : undefined}>
          <div className="editor-groups" data-split={sideBySide} style={sideBySide ? { gridTemplateColumns: splitColumns(editors.splitRatio) } : undefined}>
            {(['primary', 'secondary'] as const).map(id => {
              if (id === 'secondary' && !split) return null;
              const path = editors[id].activePath;
              return <EditorPane key={id} id={id} group={editors[id]} workspaceId={workspaceId}
                focused={editors.activeGroup === id} hidden={stacked && editors.activeGroup !== id} compact={compact}
                split={split} stacked={stacked} mobileTools={compact ? readerTools : null}
                leading={!compact && !materialsOpen && id === firstReader && <PanelToggle side="materials" open={false} onToggle={toggleMaterials} />}
                trailing={!compact && !conversationOpen && id === lastReader && <ConversationActions open={false} onToggle={toggleConversation} {...workspaceStatus} />}
                revision={path ? fileRevisions[path] ?? 0 : 0} pageRequest={pageRequests[id] ?? null}
                onFocus={editor.focus} onSwitch={editor.swapFocus} onOpen={openDocument} onOpenBeside={openBeside}
                onClose={closeTab} onCloseOthers={closeOtherTabs} onCloseRight={closeTabsToRight} onCloseAll={closeAllTabs}
                onCloseSplit={collapseSplit} onMode={editor.setMode} onPage={editor.setPage}
                editRef={editRefs[id]} guard={guard}
                onPlaceTab={placeTab} onRevealInTree={revealInTree} onReopenClosed={reopenTab}
                hasClosedTabs={editor.hasClosedTabs} onToggleFocus={compact ? undefined : layout.toggleZen} listRevision={fileLists.revision}
                launch={{ recentFiles: editor.recentFiles, onBrowse: browseFiles, onCommands: openCommands,
                  onImport: () => { reveal('materials'); setFileAction({ kind: 'import' }); } }}
                onReload={reloadFile} onCapture={attachImage} onQuote={attachQuote} />;
            })}
            {sideBySide && <EditorDivider ratio={editors.splitRatio} onResize={editor.setRatio} />}
          </div>
          {(compact ? pane === 'reader' : !conversationOpen) && !!model && <FloatingVoiceAssistant
            workspaceId={workspaceId} model={model} thinkingLevel={thinking} reading={reading} secondaryReading={secondaryReading}
            delivery={delivery} referenceConversation={referenceConversation} onReveal={id => {
              if (id) openTask(id);
              reveal('conversation');
            }} />}
        </section>
        {!compact && <div className="split-handle conversation-handle" {...layout.separator('conversation')} />}
        <section className={clsx('conversation-panel', layout.closing === 'conversation' && 'collapse-pending')} id="conversation-panel"
          data-collapse-label={t('workspaces.collapseConversation')} aria-label={t('conversations.title')} data-open={conversationOpen}>
          <div className="panel-content" inert={!conversationOpen}>
            {!compact && conversationOpen && <ConversationHeader onToggle={toggleConversation}>{taskHeader}</ConversationHeader>}
            {tasksOpen ? <TaskListView tasks={conversations} activeId={conversationId} unread={unreadIds}
              onOpen={openTask} onCreate={createConversation} onClose={() => setTasksOpen(false)} onStop={stopConversation}
              onRename={renameConversation} onDelete={deleteConversation} />
              : conversationOpen && <TaskActiveStrip tasks={otherTasks} unread={unreadIds} onOpen={openTask} />}
            <div className="conversation-workflow" hidden={tasksOpen}>
              {modelError && <p className="error-message" role="alert">{modelError}</p>}
              {modelIssues.map(issue => <p className="error-message" role="alert" key={issue.provider}>{issue.provider}：{issue.message}</p>)}
              {currentConversation
                ? <ConversationPanel workspaceId={workspaceId} conversation={currentConversation} delivery={delivery}
                  fileRevision={fileLists.revision} recentFiles={editor.recentFiles}
                  thinking={thinking} onThinkingChange={selectThinking} drafts={drafts} skillCommands={skillCommands} onRunFinished={refreshSkills}
                  models={models} model={model} onModelChange={selectModel} reading={reading} secondaryReading={secondaryReading}
                  onClearReading={clearReading} onQuote={attachQuote} onOpenDocument={openDocument}
                  onOpenBeside={compact ? undefined : openBeside} onCreateConversation={createConversation} onFilesChanged={refreshFiles} />
                : <div className="chat-empty">
                  <MessageSquare size={23} aria-hidden="true" /><p>{t('conversations.none')}</p>
                  <button type="button" className="button secondary" onClick={createConversation}>{t('conversations.create')}</button>
                </div>}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

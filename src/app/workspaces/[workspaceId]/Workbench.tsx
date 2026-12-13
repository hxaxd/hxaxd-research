'use client';

import '../../WorkbenchHeader.css';
import '../workbench.css';

import { clsx } from 'clsx';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'use-intl';

import { FloatingVoiceAssistant } from '@/app/conversations/components/composer/FloatingVoiceAssistant';
import { TaskSwitcher } from '@/app/conversations/components/TaskSwitcher';
import { ConversationPanel } from '@/app/conversations/components/ConversationPanel';
import { CreateConversationDialog } from '@/app/conversations/components/CreateConversationDialog';
import type { Conversation } from '@/app/conversations/schema';
import type { SkillCommand } from '@/app/skills/commands';
import type { RevealRequest } from '@/app/files/components/browser/use-tree-row';
import { FileBrowser, type FileBrowserAction } from '@/app/files/components/browser/FileBrowser';
import { FilePreviewHeader } from '@/app/reader/components/FilePreview';
import { CommandPalette } from '@/app/workspaces/CommandPalette';
import type { Workspace } from '@/app/workspaces/schema';
import { ShortcutHelpDialog } from '@/app/workspaces/ShortcutHelpDialog';
import { WorkspaceSwitcher } from '@/app/workspaces/WorkspaceSwitcher';

import { useWorkbenchViewport, type Viewport } from '../WorkbenchViewport';
import { ConversationActions, ConversationHeader, MaterialsHeader, PanelToggle } from './desktop/PanelHeaders';
import { useDesktopPanels } from './desktop/use-desktop-panels';
import Loading from './loading';
import { MobileHeader } from './mobile/MobileHeader';
import { useEditor } from '@/app/reader/use-editor';
import { ReaderPanel } from '@/app/reader/components/ReaderPanel';
import { useWorkspaceConversations } from '@/app/conversations/use-workspace-conversations';
import { useWorkspaceEvents } from './use-workspace-events';
import { useWorkspaceModels } from '@/app/models/use-workspace-models';
import { useWorkbenchWindow } from './use-workbench-window';
import type { readWorkbenchLocation } from '../workbench-location';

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

  const [pane, setPane] = useState(initialLocation.pane);
  const editor = useEditor(workspaceId, initialLocation.reading, initialLocation.pane, setPane);
  const { editors, navigate, reading, secondaryReading, split, openDocument, openBeside,
    openFile, closeTab, reopenTab, collapseSplit } = editor;
  const file = reading?.path ?? null;
  const openTab = (path: string, group: typeof editors.activeGroup) => openDocument({ path }, group);
  const [fileAction, setFileAction] = useState<FileBrowserAction | null>(null);
  const [readerTools, setReaderTools] = useState<HTMLElement | null>(null);
  const workbenchRef = useRef<HTMLElement>(null);
  const layout = useDesktopPanels(workbenchRef, compact ? null : width);
  const { setOpen } = layout;
  const materialsOpen = compact ? pane === 'materials' : layout.panels.materials.open;
  const conversationOpen = compact ? pane === 'conversation' : layout.panels.conversation.open;

  const reveal = useCallback((side: 'conversation' | 'materials') => {
    if (compact) navigate(side);
    else setOpen(side, true);
  }, [compact, navigate, setOpen]);
  const [revealRequest, setRevealRequest] = useState<RevealRequest | null>(null);
  const revealInTree = (path: string) => {
    reveal('materials');
    setRevealRequest(previous => ({ path, id: (previous?.id ?? 0) + 1 }));
  };
  const chat = useWorkspaceConversations({
    workspaceId, initialConversations, initialConversationId: initialLocation.conversation, workbenchRef, reveal, conversationVisible: conversationOpen,
  });
  const { conversations, conversationId, activateConversation, unreadIds, workspaceStatus, onConversationEvent,
    referenceConversation, attachQuote, attachImage, attachFile, openTask, createConversation, setTasksOpen } = chat;
  const { fileLists, fileRevisions, eventError, refreshFiles, reloadFile } = useWorkspaceEvents({
    workspaceId, editors, onWorkspaceChange: setWorkspace, onConversationEvent, onReaderRequest: request => {
      if (request.conversationId === conversationId) openDocument(request, request.pane);
    },
  });
  const selection = useWorkspaceModels();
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
    workspaceId, editor, pane, conversationId, conversations, setPane, activateConversation,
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
  const taskHeader = <TaskSwitcher chat={chat} compact={compact} />;
  const readerHeader = <FilePreviewHeader workspaceId={workspaceId} path={file} mode={reading?.mode ?? 'preview'}
    onModeChange={mode => { if (file) editor.setMode(editors.activeGroup, file, mode); }}
    onReload={() => { if (file) reloadFile(file); }} toolbarRef={setReaderTools}
    onOpenBeside={() => { if (reading) openBeside(reading); }} onCloseSplit={split ? collapseSplit : undefined} />;

  return (
    <div className={clsx('app-shell workspace-shell', compact ? 'mobile-workbench' : 'desktop-workbench')}
      style={compact ? undefined : layout.style} data-materials-open={materialsOpen} data-conversation-open={conversationOpen}
      data-compact-pane={compact ? pane : undefined}>
      {compact && <MobileHeader pane={pane} navigate={navigate} tasksOpen={chat.tasksOpen} onCloseTasks={() => setTasksOpen(false)} workspace={workspaceSwitcher} reader={readerHeader} conversation={taskHeader} {...workspaceStatus} />}
      {editor.dialog}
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
      {chat.creating && <CreateConversationDialog workspaceId={workspaceId} onCreated={chat.onCreated} open onOpenChange={chat.setCreating} />}
      <main ref={workbenchRef} style={compact ? undefined : layout.columns.main}
        className={clsx('workbench', !compact && layout.dragging && 'is-resizing')}>
        <aside className={clsx('materials-panel', layout.closing === 'materials' && 'collapse-pending')} id="materials-panel"
          tabIndex={-1} data-collapse-label={t('workspaces.collapseMaterials')} aria-label={t('files.materials')} data-open={materialsOpen}>
          <div className="panel-content" inert={!materialsOpen}>
            {!compact && materialsOpen && <MaterialsHeader onToggle={toggleMaterials}>{workspaceSwitcher}</MaterialsHeader>}
            {workspaceIssues.map(issue => <p key={issue} role="alert" className="error-message">{issue}</p>)}
            {eventError && <p className="error-message" role="alert">{eventError}</p>}
            <FileBrowser workspaceId={workspaceId} reader={editor} revisions={fileLists}
              onOpenCommands={openCommands}
              compact={compact} onChanged={refreshFiles}
              action={fileAction} onAction={setFileAction} onAttach={attachFile}
              revealRequest={revealRequest} visible={materialsOpen} />
          </div>
        </aside>
        {!compact && <div className="split-handle materials-handle" {...layout.separator('materials')} />}
        <ReaderPanel workspaceId={workspaceId} editor={editor} compact={compact} hidden={compact && pane !== 'reader'}
          mobileTools={readerTools} revisions={fileRevisions} listRevision={fileLists.revision} onReload={reloadFile}
          leading={!compact && !materialsOpen && <PanelToggle side="materials" open={false} onToggle={toggleMaterials} />}
          trailing={!compact && !conversationOpen && <ConversationActions open={false} onToggle={toggleConversation} {...workspaceStatus} />}
          onToggleFocus={compact ? undefined : layout.toggleZen} onCapture={attachImage} onQuote={attachQuote} onRevealInTree={revealInTree}
          launch={{ recentFiles: editor.recentFiles, onBrowse: browseFiles, onCommands: openCommands,
            onImport: () => { reveal('materials'); setFileAction({ kind: 'import' }); } }}>
          {(compact ? pane === 'reader' : !conversationOpen) && !!selection.model && <FloatingVoiceAssistant
            workspaceId={workspaceId} model={selection.model} thinkingLevel={selection.thinking} reading={reading} secondaryReading={secondaryReading}
            delivery={chat.delivery} referenceConversation={referenceConversation} onReveal={id => {
              if (id) openTask(id);
              reveal('conversation');
            }} />}
        </ReaderPanel>
        {!compact && <div className="split-handle conversation-handle" {...layout.separator('conversation')} />}
        <section className={clsx('conversation-panel', layout.closing === 'conversation' && 'collapse-pending')} id="conversation-panel"
          data-collapse-label={t('workspaces.collapseConversation')} aria-label={t('conversations.title')} data-open={conversationOpen}>
          <div className="panel-content" inert={!conversationOpen}>
            {!compact && conversationOpen && <ConversationHeader onToggle={toggleConversation}>{taskHeader}</ConversationHeader>}
            <ConversationPanel workspaceId={workspaceId} visible={conversationOpen} chat={chat} reader={editor} compact={compact}
              selection={selection} initialSkillCommands={initialSkillCommands} fileRevision={fileLists.revision} onFilesChanged={refreshFiles} />
          </div>
        </section>
      </main>
    </div>
  );
}

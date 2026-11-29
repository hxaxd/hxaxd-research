'use client';

import '../../WorkbenchHeader.css';
import '../workbench.css';
import '@/app/conversations/conversations.css';

import { clsx } from 'clsx';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'use-intl';

import { FloatingVoiceAssistant } from '@/app/conversations/components/composer/FloatingVoiceAssistant';
import { ConversationPanel } from '@/app/conversations/components/ConversationPanel';
import { CreateConversationDialog } from '@/app/conversations/components/CreateConversationDialog';
import { useMessageDelivery } from '@/app/conversations/components/use-message-delivery';
import type { Conversation } from '@/app/conversations/schema';
import type { SkillCommand } from '@/app/conversations/skill-command';
import { FileBrowser } from '@/app/files/components/browser/FileBrowser';
import { FileBrowserToolbar } from '@/app/files/components/browser/FileBrowserToolbar';
import { EditorDivider, splitColumns } from '@/app/files/components/editor/EditorDivider';
import { EditorPane } from '@/app/files/components/editor/EditorPane';
import { FilePreviewHeader } from '@/app/files/components/editor/FilePreview';
import { activeTab, includesEditorPath, otherGroup, type EditorGroupId } from '@/app/files/editor-layout';
import { sameReading, type ReadingContext } from '@/app/files/schema';
import { documentReading } from '@/app/files/workspace-link';
import { CommandPalette } from '@/app/workspaces/CommandPalette';
import type { Workspace } from '@/app/workspaces/schema';
import { WorkspaceSwitcher } from '@/app/workspaces/WorkspaceSwitcher';
import { EntitySwitcher } from '@/shared/ui/EntitySwitcher';

import { useWorkbenchViewport, type Viewport } from '../WorkbenchViewport';
import { DesktopHeader } from './desktop/DesktopHeader';
import { useDesktopPanels } from './desktop/use-desktop-panels';
import Loading from './loading';
import { MobileHeader } from './mobile/MobileHeader';
import { useEditorGuard } from './use-editor-guard';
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
  const { editors, pageRequests, open, close, closeActive, collapse, focus, navigate: navigateEditor, restore } = editor;
  const reading = activeTab(editors);
  const file = reading?.path ?? null;
  const comparison = activeTab(editors, otherGroup(editors.activeGroup));
  const secondaryReading = sameReading(reading, comparison) ? null : comparison;
  const split = editors.secondary.tabs.length > 0;
  const { readerRef, sideBySide, stacked, deferReaderResize } = useReaderViewport({ split, compact, file, comparison: comparison?.path });
  const [papersOnly, setPapersOnly] = useState(false);
  const [creatingConversation, setCreatingConversation] = useState(false);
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
  const { conversations, conversationId, currentConversation, selectConversation, activateConversation,
    addConversation, renameConversation, deleteConversation, referenceConversation, drafts, attachQuote, attachImage } = useWorkspaceConversations({
    workspaceId, initialConversations, initialConversationId: initialLocation.conversation, workbenchRef, reveal,
  });
  const delivery = useMessageDelivery();
  const revealEditor = useCallback((group: EditorGroupId) => {
    focus(group);
    navigate('reader');
  }, [focus, navigate]);
  const { guard, allowLeave, editRefs, dialog: unsavedDialog } = useEditorGuard(revealEditor);
  const openDocument = useCallback((target: ReadingContext, group: EditorGroupId | 'active' | 'beside' = 'active') => {
    const destination = group === 'active' ? editors.activeGroup : group === 'beside' ? otherGroup(editors.activeGroup) : group;
    guard(editors[destination].activePath === target.path ? [] : [destination], () => {
      const next = documentReading(target);
      // Plain file and tab opens preserve any mode/position already stored in that group.
      if (target.mode === undefined) delete next.mode;
      open(next, destination, 'reader', true);
      setPane('reader');
    });
  }, [editors, guard, open]);
  const openBeside = useCallback((target: ReadingContext) => openDocument(target, 'beside'), [openDocument]);
  const openFileBeside = useCallback((path: string) => openDocument({ path }, 'secondary'), [openDocument]);
  const openFile = useCallback((path: string) => openDocument({ path }), [openDocument]);
  const groupsForClose = useCallback((id: EditorGroupId, path: string) => {
    const groups: EditorGroupId[] = editors[id].activePath === path ? [id] : [];
    if (id === 'primary' && editors.primary.tabs.length === 1) groups.push('secondary');
    return groups;
  }, [editors]);
  const closeTab = useCallback((id: EditorGroupId, path: string) => {
    guard(groupsForClose(id, path), () => close(id, path));
  }, [close, groupsForClose, guard]);
  const clearReading = useCallback(() => {
    guard(file ? groupsForClose(editors.activeGroup, file) : [], () => {
      closeActive();
      setPane('conversation');
    });
  }, [closeActive, editors.activeGroup, file, groupsForClose, guard]);
  const collapseSplit = useCallback(() => {
    guard(editors.activeGroup === 'primary' ? ['secondary'] : ['primary', 'secondary'], collapse);
  }, [collapse, editors.activeGroup, guard]);
  const allowMutation = useCallback((target: string, kind: 'move' | 'delete') => {
    const groups = (['primary', 'secondary'] as const).filter(id => {
      const path = editors[id].activePath;
      return path && includesEditorPath(target, path);
    });
    if (kind === 'delete' && !groups.includes('secondary') && editors.primary.tabs.every(tab => includesEditorPath(target, tab.path)))
      groups.push('secondary');
    return allowLeave(groups);
  }, [allowLeave, editors]);
  const { commandsOpen, openCommands, closeCommands } = useWorkbenchWindow({
    workspaceId, editors, pane, conversationId, conversations, restore, setPane, activateConversation, allowLeave,
  });
  const { fileLists, fileRevisions, fileError, refreshFiles, reloadFile } = useWorkspaceFiles({
    workspaceId, editors, onWorkspaceChange: setWorkspace, onReaderRequest: request => {
      if (request.conversationId === conversationId) openDocument(request, request.pane);
    },
  });
  const { models, model, modelError, modelIssues, thinking, selectModel, selectThinking } = useWorkspaceModels();
  const browseFiles = useCallback(() => {
    reveal('materials');
    requestAnimationFrame(() => workbenchRef.current?.querySelector<HTMLInputElement>('.file-search input')?.focus());
  }, [reveal]);
  const toggleMaterials = useCallback(() => setOpen('materials', !materialsOpen), [setOpen, materialsOpen]);
  const toggleConversation = useCallback(() => setOpen('conversation', !conversationOpen), [setOpen, conversationOpen]);
  const workspaceSwitcher = useMemo(() => <WorkspaceSwitcher workspace={workspace} workspaces={workspaces} onRenamed={setWorkspace} />,
    [workspace, workspaces]);
  const conversationSwitcher = useMemo(() => (
    <EntitySwitcher key={conversationId} className="conversation-name" value={conversationId ?? ''}
      label={t('conversations.switch')} nameLabel={t('conversations.name')} items={conversations} onSelect={selectConversation}
      createLabel={t('conversations.create')} onCreate={() => setCreatingConversation(true)} onSave={renameConversation}
      onDelete={deleteConversation} deleteLabel={name => t('conversations.deleteNamed', { name })} />
  ), [conversationId, conversations, selectConversation, t, renameConversation, deleteConversation]);
  const readerHeader = <FilePreviewHeader workspaceId={workspaceId} path={file} mode={reading?.mode ?? 'preview'}
    onModeChange={mode => { if (file) editor.setMode(editors.activeGroup, file, mode); }}
    onReload={() => { if (file) reloadFile(file); }} toolbarRef={setReaderTools}
    onOpenBeside={() => { if (reading) openBeside(reading); }} onCloseSplit={split ? collapseSplit : undefined} />;

  return (
    <div className={clsx('app-shell workspace-shell', compact ? 'mobile-workbench' : 'desktop-workbench')}
      style={compact ? undefined : layout.style} data-materials-open={materialsOpen} data-conversation-open={conversationOpen}
      data-compact-pane={compact ? pane : undefined}>
      {compact
        ? <MobileHeader pane={pane} navigate={navigate} workspace={workspaceSwitcher} reader={readerHeader} conversation={conversationSwitcher} />
        : <DesktopHeader style={layout.columns.header} workspace={workspaceSwitcher} path={file} conversation={conversationSwitcher}
          materialsOpen={materialsOpen} conversationOpen={conversationOpen}
          toggleMaterials={toggleMaterials} toggleConversation={toggleConversation} />}
      {unsavedDialog}
      {commandsOpen && <CommandPalette onDismiss={closeCommands} workspaceId={workspaceId} workspaces={workspaces}
        revision={fileLists.revision} onOpenFile={openFile} compact={compact} actions={{
          toggleMaterials: compact ? () => navigate('materials') : toggleMaterials,
          toggleConversation: compact ? () => navigate('conversation') : toggleConversation,
          newConversation: () => setCreatingConversation(true),
        }} />}
      {creatingConversation && <CreateConversationDialog workspaceId={workspaceId} onCreated={conversation => {
        addConversation(conversation);
        selectConversation(conversation.id);
        reveal('conversation');
      }} open onOpenChange={setCreatingConversation} />}
      <main ref={workbenchRef} style={compact ? undefined : layout.columns.main}
        className={clsx('workbench', !compact && layout.dragging && 'is-resizing')}>
        <aside className={clsx('materials-panel', layout.closing === 'materials' && 'collapse-pending')} id="materials-panel"
          tabIndex={-1} data-collapse-label={t('workspaces.collapseMaterials')} aria-label={t('files.materials')} data-open={materialsOpen}>
          <div className="panel-content" inert={!materialsOpen}>
            {workspaceIssues.map(issue => <p key={issue} role="alert" className="error-message">{issue}</p>)}
            {fileError && <p className="error-message" role="alert">{fileError}</p>}
            <FileBrowserToolbar onOpenCommands={openCommands} workspaceId={workspaceId} papersOnly={papersOnly}
              onPapersOnlyChange={setPapersOnly} onChanged={refreshFiles} onOpenFile={openFile} />
            <FileBrowser workspaceId={workspaceId} papersOnly={papersOnly} revisions={fileLists} activePath={file}
              onOpenFile={openFile} onOpenBeside={openFileBeside} compact={compact} onChanged={refreshFiles}
              onRenamed={editor.renamePath} onRemoved={editor.removePath} allowMutation={allowMutation} />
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
                revision={path ? fileRevisions[path] ?? 0 : 0} pageRequest={pageRequests[id] ?? null}
                onFocus={editor.focus} onSwitch={editor.swapFocus} onOpen={openDocument} onOpenBeside={openBeside}
                onClose={closeTab} onCloseSplit={collapseSplit} onMode={editor.setMode} onPage={editor.setPage}
                editRef={editRefs[id]} guard={guard}
                onReload={reloadFile} onBrowse={browseFiles} onCapture={attachImage} onQuote={attachQuote} />;
            })}
            {sideBySide && <EditorDivider ratio={editors.splitRatio} onResize={editor.setRatio} />}
          </div>
          {(compact ? pane === 'reader' : !conversationOpen) && !!model && <FloatingVoiceAssistant
            workspaceId={workspaceId} model={model} thinkingLevel={thinking} reading={reading} secondaryReading={secondaryReading}
            delivery={delivery} referenceConversation={referenceConversation} onReveal={id => {
              if (id) selectConversation(id);
              reveal('conversation');
            }} />}
        </section>
        {!compact && <div className="split-handle conversation-handle" {...layout.separator('conversation')} />}
        <section className={clsx('conversation-panel', layout.closing === 'conversation' && 'collapse-pending')} id="conversation-panel"
          data-collapse-label={t('workspaces.collapseConversation')} aria-label={t('conversations.title')} data-open={conversationOpen}>
          <div className="panel-content" inert={!conversationOpen}>
            {modelError && <p className="error-message" role="alert">{modelError}</p>}
            {modelIssues.map(issue => <p className="error-message" role="alert" key={issue.provider}>{issue.provider}：{issue.message}</p>)}
            {currentConversation
              ? <ConversationPanel workspaceId={workspaceId} conversation={currentConversation} delivery={delivery}
                thinking={thinking} onThinkingChange={selectThinking} drafts={drafts} skillCommands={skillCommands} onRunFinished={refreshSkills}
                models={models} model={model} onModelChange={selectModel} reading={reading} secondaryReading={secondaryReading}
                onClearReading={clearReading} onQuote={attachQuote} onOpenDocument={openDocument} onFilesChanged={refreshFiles} />
              : <div className="chat-empty">
                <p>{t('conversations.none')}</p>
                <button type="button" className="button secondary" onClick={() => setCreatingConversation(true)}>{t('conversations.create')}</button>
              </div>}
          </div>
        </section>
      </main>
    </div>
  );
}

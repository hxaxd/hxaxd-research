import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';

import { startModelServer } from '../support/model-server.ts';
import { startWorkbenchServer } from '../support/workbench-server.mjs';
import { checkConversationScroll } from './conversation-scroll.mjs';
import { checkColors } from './workbench-colors.mjs';
import { checkConversationComposer, checkConversationStreamRecovery, checkSkillSettings } from './interactions/composer-conversations.mjs';
import { checkComposerActions, checkComposerInputModes, checkComposerVoice } from './interactions/composer-ergonomics.mjs';
import { checkConversationContextMenus, checkEditorTabContextMenus, checkMaterialsContextMenus, checkSwitcherContextMenus } from './interactions/context-menus.mjs';
import { checkExpandedDirectoryEvent, checkLongDraft, checkReaderSurvivesDirectoryChanges, checkTablePreview, checkTextEditingAndFileManagement } from './interactions/editor-files.mjs';
import { checkModelRefreshRaces } from './interactions/model-settings.mjs';
import { checkConcurrentFirstQuotes, checkFirstConversationAfterGoingBack, checkHtmlTrustDialog, checkReadingWorkflow } from './interactions/quotes.mjs';
import { checkSpatialEditor, checkSpatialMaterials, checkSpatialTouch } from './interactions/spatial-interactions.mjs';
import { checkTaskSync, checkTaskWorkbench, checkTouchTaskList } from './interactions/tasks.mjs';
import { checkEditorTabsAndSplit } from './interactions/tabs-split.mjs';
import { checkFloatingVoice } from './interactions/voice.mjs';
import { checkCommandThemes, checkWorkbenchShortcuts } from './interactions/workbench-ergonomics.mjs';
import { checkLayout, checkTypography } from './workbench-layout.mjs';

const layoutOnly = process.argv[2] === '--layout';
let url = layoutOnly ? process.argv[3] : undefined;
let browser, server, model;
const streamReply = new PassThrough({ objectMode: true });

before(async () => {
  browser = await chromium.launch();
  if (url) return;
  server = await startWorkbenchServer({}, { pdfAssets: !layoutOnly });
  model = await startModelServer({ streamReply });
  const workspace = await server.createWorkspace();
  await writeFile(path.join(workspace.directory, 'notes.txt'), 'Study material for the reading workflow.');
  await writeFile(path.join(server.dataDir, 'pi/models.json'), JSON.stringify(model.config));
  const id = crypto.randomUUID();
  const response = await server.api(workspace.resource + '/conversations', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, name: '阅读讨论' }),
  });
  assert.equal(response.status, 201, await response.text());
  url = server.origin + workspace.resource + '?conversation=' + id;
});
after(async () => {
  streamReply.end();
  await browser?.close();
  await model?.close();
  await server?.close();
});

test('layout changes preserve the draft and keep settings usable', () => checkLayout(browser, url));
if (!layoutOnly) {
  test('touch settings persist across reloads and reset typography separately from appearance', () => checkTypography(browser, server));
  test('switchers close on a second click, rename without shifting, and confirm deletion', () => checkSwitcherContextMenus(browser, server));
  test('material rows and the tree background open only their own menus', () => checkMaterialsContextMenus(browser, server));
  test('tab context menus close tabs in bulk without losing dirty drafts', () => checkEditorTabContextMenus(browser, server));
  test('messages, attachments and conversation history offer distinct menus and preserve native actions', () => checkConversationContextMenus(browser, server));
  test('going back before the first conversation was created keeps it available', () =>
    checkFirstConversationAfterGoingBack(browser, server));
  test('quoting two files while the first conversation is being created keeps both excerpts in one draft', () =>
    checkConcurrentFirstQuotes(browser, server));
  test('conversation streams recover revisions and open workspace links in the current or a new tab', () => checkConversationStreamRecovery(browser, url));
  test('creating a folder preserves the current reader and editing the document reloads it', () =>
    checkReaderSurvivesDirectoryChanges(browser, server));
  test('reader tabs and independent split panes persist and adapt to compact windows', () => checkEditorTabsAndSplit(browser, server));
  test('table previews preserve delimited records, source edits, quotes and independent worksheets', () => checkTablePreview(browser, server));
  test('drafts beyond the preview limit can be saved twice, reopened and reloaded after a disk conflict', () => checkLongDraft(browser, server));
  test('text editing preserves drafts through disk changes and material actions update open tabs', () =>
    checkTextEditingAndFileManagement(browser, server));
  test('floating voice sends directly with the active reading and reveals the reply', () => checkFloatingVoice(browser, server, model));
  test('an event naming only an expanded directory refreshes that directory', () => checkExpandedDirectoryEvent(browser, server));
  test('speech retries on mount and pending speech and model lists cannot override a disconnect', () => checkModelRefreshRaces(browser));
  test('HTML selections clear correctly and scripts run only after accessible confirmation', () => checkHtmlTrustDialog(browser, server));
  test('reading selections, model settings and search preserve the draft', () => checkReadingWorkflow(browser, url));
  test('skill settings and completed runs refresh slash commands without a reload', () => checkSkillSettings(browser, url));
  test('slash compaction, composer attachments and confirmed conversation deletion work end to end', () =>
    checkConversationComposer(browser, server, model));
  test('composer voice returns focus, merges dictation and docks after the first message', () => checkComposerVoice(browser, server));
  test('composer actions attach workspace materials, cancel one upload, fold pastes and show context usage', () => checkComposerActions(browser, server));
  test('composer sends, switches models, edits its queue and stops by keyboard', () => checkComposerInputModes(browser, server, false));
  test('composer sends, switches models, edits its queue and stops by touch', () => checkComposerInputModes(browser, server, true));
  test('the task workbench tracks live runs and opens files linked in replies', () => checkTaskWorkbench(browser, server));
  test('tasks follow another client and reconcile after reconnect without disturbing drafts or reading', () => checkTaskSync(browser, server));
  test('the compact task list is operable by touch', () => checkTouchTaskList(browser, url));
  test('the command palette searches tasks and previews, cancels, and commits themes', () => checkCommandThemes(browser, server));
  test('global shortcuts manage panels, editor tabs, shortcuts help and divider widths', () => checkWorkbenchShortcuts(browser, server));
  test('spatial editor tabs, breadcrumbs and recent files support direct manipulation', () => checkSpatialEditor(browser, server));
  test('spatial material moves, keyboard editing and composer drops preserve workspace paths', () => checkSpatialMaterials(browser, server));
  test('spatial editor and attachment actions have touch alternatives', () => checkSpatialTouch(browser, server));
  test('palette previews match the workbench and text remains legible', () => checkColors(browser, server));
  test('streaming replies follow the bottom and preserve a reader’s position in history', () =>
    checkConversationScroll(browser, url, streamReply));
}

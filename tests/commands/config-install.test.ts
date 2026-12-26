import { execFile } from 'node:child_process';
import { copyFile, glob, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import GithubSlugger from 'github-slugger';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { toString } from 'mdast-util-to-string';
import { visit } from 'unist-util-visit';
import { expect, test } from 'vitest';

const execute = promisify(execFile);

test('installation creates the annotated runtime configuration and preserves existing settings', async () => {
  await mkdir(path.resolve('.runtime/dev'), { recursive: true });
  const root = await mkdtemp(path.resolve('.runtime/dev/config-install-'));
  const app = path.join(root, 'src/app');
  const command = path.join(app, 'config.mjs');
  const template = path.resolve('config.default.jsonc');
  const env = { ...process.env, APP_CONFIG_FILE: '' };
  try {
    await mkdir(app, { recursive: true });
    await copyFile(path.resolve('src/app/config.mjs'), command);
    await copyFile(template, path.join(root, 'config.default.jsonc'));
    await execute(process.execPath, [command, '--init'], { env });
    const target = path.join(root, '.runtime/config.jsonc');
    expect(await readFile(target, 'utf8')).toBe(await readFile(template, 'utf8'));
    const loaded = JSON.parse((await execute(process.execPath, [command], { env })).stdout);
    expect(loaded.dataDir).toBe(path.join(root, '.runtime/data'));
    const custom = '// User settings\n{"agent":{"maxRetries":0}}';
    await writeFile(target, custom);
    await execute(process.execPath, [command, '--init'], { env });
    expect(await readFile(target, 'utf8')).toBe(custom);
    const alternate = path.join(root, 'custom/settings.jsonc');
    const alternateEnv = { ...env, APP_CONFIG_FILE: alternate };
    await execute(process.execPath, [command, '--init'], { env: alternateEnv });
    expect(await readFile(alternate, 'utf8')).toBe(await readFile(template, 'utf8'));
    await writeFile(alternate, '{unfinished');
    await execute(process.execPath, [command, '--init'], { env: alternateEnv });
    expect(await readFile(alternate, 'utf8')).toBe('{unfinished');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('installed skills and prompts match their sources and local handbook links reach their files and sections', async () => {
  await mkdir(path.resolve('.runtime/dev'), { recursive: true });
  const root = await mkdtemp(path.resolve('.runtime/dev/installed-skills-'));
  const templateDir = path.join(root, 'templates');
  const config = path.join(root, 'config.jsonc');
  try {
    await writeFile(config, JSON.stringify({ templateDir, dataDir: path.join(root, 'data') }));
    await execute(process.execPath, ['src/app/install.mjs'], { env: { ...process.env, APP_CONFIG_FILE: config } });
    const files = new Set(await readdir(templateDir, { recursive: true }));
    const sections = new Map<string, Set<string>>();
    const links: { source: string; url: string; target: string; anchor: string }[] = [];
    for await (const entry of glob(['skills/**', 'app/*/skills/**', 'app/*/prompts/**'], { cwd: 'src', withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const source = path.join(entry.parentPath, entry.name);
      const file = path.relative('src', source);
      const installed = await readFile(path.join(templateDir, file));
      expect(installed.equals(await readFile(source)), file).toBe(true);
      if (!file.endsWith('.md') || !file.split(path.sep).includes('skills')) continue;
      const slugs = new GithubSlugger();
      const headings = new Set<string>();
      sections.set(file, headings);
      visit(fromMarkdown(installed), node => {
        if (node.type === 'heading') headings.add(slugs.slug(toString(node)));
        if (node.type !== 'link' && node.type !== 'image' && node.type !== 'definition') return;
        if (/^(?:[a-z][\w+.-]*:|\/)/i.test(node.url)) return;
        const [href, anchor = ''] = node.url.split('#');
        const target = href ? path.join(path.dirname(file), decodeURIComponent(href)).replace(/[\\/]$/, '') : file;
        links.push({ source: file + ':' + node.position!.start.line, url: node.url, target, anchor: decodeURIComponent(anchor) });
      });
    }
    for (const { source, url, target, anchor } of links) {
      const location = source + ' → ' + url;
      expect(files.has(target), location).toBe(true);
      if (anchor && target.endsWith('.md')) expect(sections.get(target), location).toContain(anchor);
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('resource installation updates runtime templates while preserving personal configuration', async () => {
  await mkdir(path.resolve('.runtime/dev'), { recursive: true });
  const root = await mkdtemp(path.resolve('.runtime/dev/template-install-'));
  const file = path.join(root, 'config.jsonc');
  const templateDir = path.join(root, 'templates');
  const dataDir = path.join(root, 'data');
  const personal = '// Personal configuration\n' + JSON.stringify({ dataDir, templateDir, agent: { maxRetries: 0 } });
  const env = { ...process.env, APP_CONFIG_FILE: file };
  const command = path.resolve('src/app/install.mjs');
  try {
    await writeFile(file, personal);
    const customSkill = path.join(dataDir, 'skills', 'personal', 'SKILL.md');
    await mkdir(path.dirname(customSkill), { recursive: true });
    await writeFile(customSkill, 'Personal skill');
    await execute(process.execPath, [command], { env });
    const files = await readdir(templateDir, { recursive: true });
    const skill = path.join(templateDir, files.find(file => path.basename(file) === 'SKILL.md')!);
    const original = await readFile(skill, 'utf8');
    const obsolete = path.join(path.dirname(skill), 'obsolete.md');
    await writeFile(skill, 'temporary runtime change');
    await writeFile(obsolete, 'stale template');
    await execute(process.execPath, [command], { env });
    expect(await readFile(skill, 'utf8')).toBe(original);
    await expect(readFile(obsolete, 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
    expect(await readFile(customSkill, 'utf8')).toBe('Personal skill');
    expect(await readFile(file, 'utf8')).toBe(personal);

    await writeFile(skill, 'Personal edits');
    await writeFile(file, JSON.stringify({ templateDir, dataDir: templateDir }));
    await expect(execute(process.execPath, [command], { env })).rejects.toThrow('Template directory would overwrite user skills');
    expect(await readFile(skill, 'utf8')).toBe('Personal edits');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('native configuration command resolves custom paths, preserves defaults and rejects invalid configuration', async () => {
  await mkdir(path.resolve('.runtime/dev'), { recursive: true });
  const root = await mkdtemp(path.resolve('.runtime/dev/config-'));
  const file = path.join(root, 'config.json');
  const command = path.resolve('src/app/config.mjs');
  const env = { ...process.env, APP_CONFIG_FILE: file };
  const configuration = { dataDir: path.join(root, 'data'), envDir: path.relative(process.cwd(), path.join(root, 'env')),
    tempDir: path.join(root, 'temp'), agent: { maxRetries: 0 },
    network: { allowedOrigins: ['HTTPS://Research.Example.com:443/some/path', 'http://192.168.1.20:8642/'], trustProxy: true } };
  try {
    await writeFile(file, '\uFEFF// Application configuration\n' + JSON.stringify(configuration));
    const resolved = JSON.parse((await execute(process.execPath, [command], { env, cwd: root })).stdout);
    expect(resolved).toMatchObject({ dataDir: configuration.dataDir, stagingDir: configuration.tempDir,
      texDir: path.resolve(configuration.envDir, 'tex'), ocrDir: path.resolve(configuration.envDir, 'ocr'),
      translationDir: path.resolve(configuration.envDir, 'translation'), agent: { retryEnabled: true, maxRetries: 0 },
      userSkillsDir: path.join(configuration.dataDir, 'skills'),
      network: { allowedOrigins: ['https://research.example.com', 'http://192.168.1.20:8642'], trustProxy: true } });
    for (const invalid of [{ files: { audioBytes: -1 } }, { envDr: 'misspelled' }, { ocr: { device: 'cuda:0' } }, { network: { proxy: 'not-a-url' } }, { network: { proxy: 'socks5://localhost:1080' } },
      { network: { allowedOrigins: ['ftp://example.com'] } }, { network: { trustProxy: 'true' } }]) {
      await writeFile(file, JSON.stringify(invalid));
      await expect(execute(process.execPath, [command], { env })).rejects.toThrow();
      expect(JSON.parse(await readFile(file, 'utf8'))).toEqual(invalid);
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('the annotated default template loads and JSON comments preserve literal command arguments', async () => {
  const command = path.resolve('src/app/config.mjs');
  const example = path.resolve('config.default.jsonc');
  const env = { ...process.env, APP_CONFIG_FILE: example };
  const loaded = JSON.parse((await execute(process.execPath, [command], { env })).stdout);
  expect(loaded).toMatchObject({ files: { uploadFiles: 1000 }, ocr: { device: 'gpu:0' },
    network: { allowedOrigins: [], trustProxy: false } });
  expect(loaded.translation.modelsCommand).toContain('--pi-dir');
  await mkdir(path.resolve('.runtime/dev'), { recursive: true });
  const root = await mkdtemp(path.resolve('.runtime/dev/config-comments-'));
  const file = path.join(root, 'config.jsonc');
  const args = ['custom-program', 'https://example.com/v1', 'literal/*not a comment*/'];
  try {
    await writeFile(file, '/* Command override */\n' + JSON.stringify({ translation: { modelsCommand: args } }));
    const resolved = JSON.parse((await execute(process.execPath, [command], { env: { ...env, APP_CONFIG_FILE: file } })).stdout);
    expect(resolved.translation.modelsCommand).toEqual(args);
    await writeFile(file, '// Incomplete edit\n{"files":');
    await expect(execute(process.execPath, [command], { env: { ...env, APP_CONFIG_FILE: file } })).rejects.toThrow();
    expect(await readFile(file, 'utf8')).toBe('// Incomplete edit\n{"files":');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

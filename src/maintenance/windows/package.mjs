import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('Run with x64 Node.js on Windows.');
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const tools = import.meta.dirname;
const output = path.resolve('dist');
const inno = [process.env.LOCALAPPDATA + '/Programs', process.env.ProgramFiles, process.env['ProgramFiles(x86)']]
  .map(dir => path.join(dir, 'Inno Setup 7', 'ISCC.exe')).find(existsSync);
if (!inno) throw new Error('Install Inno Setup 7.');
const csc = path.join(process.env.SystemRoot, 'Microsoft.NET/Framework64/v4.0.30319/csc.exe');
const offline = 'hxaxd-research-windows-x64.exe';
const online = 'hxaxd-research-windows-x64-online.exe';
const stage = mkdtempSync(path.join(tmpdir(), 'hx-'));
const env = { ...process.env, NEXT_TELEMETRY_DISABLED: '1' };
delete env.APP_CONFIG_FILE;
delete env.NODE_ENV;

function run(command, args) {
  execFileSync(command, args, { cwd: stage, env, stdio: 'inherit' });
}

function compile(name, file, defines = []) {
  run(inno, ['-q', '-o' + output, '-f' + name.slice(0, -4), '-dVersionName=' + version,
    '-dStage=' + stage, ...defines, path.join(tools, file)]);
}

function hash(name) {
  return createHash('sha256').update(readFileSync(path.join(output, name))).digest('hex');
}

function buildTray() {
  const png = readFileSync('public/icons/icon-192.png');
  const header = Buffer.from([0,0,1,0,1,0,192,192,0,0,1,0,32,0,0,0,0,0,22,0,0,0]);
  header.writeUInt32LE(png.length, 14);
  writeFileSync(path.join(stage, 'workbench.ico'), Buffer.concat([header, png]));
  run(csc, ['/nologo', '/target:winexe', '/optimize+', '/codepage:65001', '/win32icon:workbench.ico',
    '/r:System.Net.Http.dll', '/out:hxaxd-research.exe', path.join(tools, 'Tray.cs')]);
}

try {
  const tracked = execFileSync('git', ['ls-files', '-z', '--', 'src', 'patches', 'public', 'LICENSE',
    'package*.json', 'config.default.jsonc', 'tsconfig.json', 'next.config.ts', 'postcss.config.mjs'],
  { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  for (const file of tracked.split('\0').filter(Boolean)) {
    const target = path.join(stage, file);
    mkdirSync(path.dirname(target), { recursive: true });
    copyFileSync(file, target);
  }

  buildTray();
  run(process.execPath, [env.npm_execpath, 'run', 'setup']);
  run(process.execPath, [env.npm_execpath, 'prune', '--omit=dev', '--ignore-scripts', '--no-save']);
  // The server runs from the install directory. Keep the builder's profile path out of the release.
  for (const ext of ['js', 'json']) {
    const file = path.join(stage, '.next', 'required-server-files.' + ext);
    writeFileSync(file, readFileSync(file, 'utf8').replaceAll(JSON.stringify(stage), '"."'));
  }
  // Turbopack links external packages back to the build machine.
  cpSync(path.join(stage, '.next/node_modules'), path.join(stage, 'externals'), { recursive: true, dereference: true });
  copyFileSync(process.execPath, path.join(stage, 'node.exe'));
  copyFileSync(path.join(path.dirname(process.execPath), 'LICENSE'), path.join(stage, 'Node-LICENSE.txt'));

  mkdirSync(output, { recursive: true });
  compile(offline, 'offline.iss');
  const digest = hash(offline);
  compile(online, 'online.iss', ['-dDigest=' + digest, '-dFileSize=' + statSync(path.join(output, offline)).size,
    '-dPackageUrl=https://github.com/hxaxd/hxaxd-research/releases/download/v' + version + '/' + offline]);
  writeFileSync(path.join(output, 'SHA256SUMS.txt'), digest + '  ' + offline + '\n' + hash(online) + '  ' + online + '\n');
  console.log('Windows packages:', output);
} finally {
  rmSync(stage, { recursive: true, force: true, maxRetries: 4 });
}

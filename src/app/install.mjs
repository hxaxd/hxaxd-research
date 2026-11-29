import { cpSync, existsSync, mkdirSync, realpathSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeConfig, readAppConfig } from './config.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
initializeConfig(root);
const { templateDir, userSkillsDir } = readAppConfig(root);
const templates = [
  'app/settings/skills',
  'app/latex/skills',
  'app/translation/skills',
  'app/conversations/skills',
  'app/translation/prompts',
];

function contains(directory, child) {
  const relative = path.relative(directory, child);
  return relative === '' || (relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
}
const userSkillsPath = existsSync(userSkillsDir) ? realpathSync(userSkillsDir) : userSkillsDir;
for (const entry of templates) {
  const target = path.join(templateDir, entry);
  const targetPath = existsSync(target) ? realpathSync(target) : target;
  if (contains(target, userSkillsDir) || contains(userSkillsDir, target)
    || contains(targetPath, userSkillsPath) || contains(userSkillsPath, targetPath))
    throw new Error(`Template directory would overwrite user skills: ${target}`);
}

mkdirSync(templateDir, { recursive: true });
cpSync(path.join(root, 'config.default.jsonc'), path.join(templateDir, 'config.default.jsonc'));
for (const entry of templates) {
  const target = path.join(templateDir, entry);
  rmSync(target, { recursive: true, force: true });
  cpSync(path.join(root, 'src', entry), target, { recursive: true });
}
console.log(`Installed templates in ${templateDir}`);

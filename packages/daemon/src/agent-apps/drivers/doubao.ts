/**
 * Doubao Work (豆包工作): a person uploads a plugin to it as a ZIP (插件 · 技能 → 插件 → + 添加 → 上传插件). The engine gives
 * the steps and, with `agents prepare`, the ZIP to upload, `<home>/agent-plugins/doubao/open-artifacts-doubao.zip`,
 * written by `writeDoubaoZip` from the plugin this runtime carries (`vendor/agent-plugins/doubao/`, whole as it is: a
 * light skill and its launcher, which downloads a runtime on first use; the skill is never added to it).
 *
 * Doubao copies the skill of a plugin it is given to
 * `<config>/<profile>/.doubaowork/agent_mode/workspace/.user_skills/<skill>/` (`<config>`: `~/Library/Application
 * Support/DoubaoWork`; the profile folder was `Default` where this was measured, Doubao Work 2.40.3), so the plugin is
 * there when one profile folder has `.user_skills/open-artifacts/SKILL.md`, and its version is that file's
 * `metadata.generated-by: open-artifacts <version>`. That file is the only one read in Doubao's folders, which hold the
 * person's sessions and sign-in. The app is `DoubaoWork.app` (bundle id `com.work.pc.doubao`). macOS only: where Doubao
 * Work keeps its files on other systems is not known here, so there it is not looked for (`detection-other-system`).
 */

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SKILL_GENERATED_BY, skillFileKey } from '@openartifactsai/protocol';
import { readZip } from '@openartifactsai/server-sdk/zip';
import { DOUBAO_LIMITS, DOUBAO_ZIP_NAME, writeDoubaoZip } from '../../doubao-package.ts';
import type { AgentsContext } from '../context.ts';
import type { AgentGuide } from '../contract.ts';
import { nothingFound, type AgentDriver, type Detection, type FoundPlugin } from '../driver.ts';
import { isLink, PLUGIN_NAME, readText, record, text, type PluginFolder } from '../files.ts';
import { prepareSteps, preparedFolder } from './shared.ts';

const TITLE = 'Doubao Work';
/** The profile folder Doubao Work uses first (the only one where this was measured). */
const DEFAULT_PROFILE = 'Default';
/** Where, in a profile folder, Doubao keeps the skill of a plugin it was given. */
const USER_SKILLS = ['.doubaowork', 'agent_mode', 'workspace', '.user_skills'];

const configDir = (ctx: AgentsContext): string | null => (ctx.platform === 'darwin' ? join(ctx.userHome, 'Library', 'Application Support', 'DoubaoWork') : null);

/** The version a skill's `generated-by` names (`open-artifacts 0.26.0`), or `null`. */
const generatedVersion = (skillFile: string | null): string | null => {
  const said = skillFile === null ? null : skillFileKey(skillFile, SKILL_GENERATED_BY);
  return said ? (/(\d+\.\d+\.\d+[\w.+-]*)\s*$/.exec(said)?.[1] ?? null) : null;
};

/** The profile folders of the configuration folder, `Default` first, then by name. */
function profiles(config: string): string[] {
  try {
    return readdirSync(config, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort((a, b) => (a === DEFAULT_PROFILE ? -1 : b === DEFAULT_PROFILE ? 1 : a < b ? -1 : a > b ? 1 : 0));
  } catch {
    return [];
  }
}

/** The plugin's skill in a profile folder, when it has one: its version, or what is wrong. */
function skillIn(profile: string): FoundPlugin | null {
  const dir = join(profile, ...USER_SKILLS, PLUGIN_NAME);
  const file = join(dir, 'SKILL.md');
  const content = readText(file);
  if (content === null) return null;
  const version = generatedVersion(content);
  const dev = isLink(dir);
  return { version, path: dir, source: 'copy', ...(dev ? { dev } : {}), ...(version ? {} : { problem: { code: 'broken-manifest-unreadable', args: { path: file } } }) };
}

function detect(ctx: AgentsContext): Detection {
  const detection = nothingFound();
  const config = configDir(ctx);
  if (!config) {
    detection.notes.push({ code: 'detection-other-system', args: { title: TITLE } });
    return detection;
  }
  for (const profile of profiles(config)) {
    const found = skillIn(join(config, profile));
    if (found) {
      detection.current = found;
      break;
    }
  }
  return detection;
}

/** What the prepared ZIP in `dir` says: `plugin.json`'s name and version, and the version its skill was rendered by. */
function readPreparedZip(dir: string): PluginFolder {
  try {
    const files = readZip(readFileSync(join(dir, DOUBAO_ZIP_NAME)), DOUBAO_LIMITS.fileBytes);
    const manifest = record(JSON.parse(files.get('plugin.json')?.().toString('utf8') ?? 'null'));
    const skill = files.get(`skills/${PLUGIN_NAME}/SKILL.md`)?.().toString('utf8') ?? null;
    return { name: text(manifest?.name), version: text(manifest?.version), runtime: generatedVersion(skill), readable: !!manifest };
  } catch {
    return { name: null, version: null, runtime: null, readable: false };
  }
}

export const doubao: AgentDriver = {
  id: 'doubao',
  title: TITLE,
  method: 'guide',
  bundles: ['DoubaoWork.app'],
  configDir,
  wrapper: 'doubao',
  prepare: {
    manifest: 'plugin.json',
    read: readPreparedZip,
    zip: { name: DOUBAO_ZIP_NAME, write: (wrapper, out) => writeDoubaoZip(wrapper, out) },
  },
  detect,
  guide: (ctx, status) => {
    const { state, path } = status.plugin;
    if (state === 'dev') return [{ code: 'guide-dev-link', args: { path: path ?? '' }, ...(path ? { path } : {}) }];
    const prepared = preparedFolder(ctx, doubao)!;
    const zip = prepared.path;
    const steps: AgentGuide['steps'] = [];
    // Installed at this version (or a newer one): nothing to upload.
    if (state !== 'current' && state !== 'newer') {
      steps.push(...prepareSteps(doubao.id, prepared), { code: state === 'outdated' ? 'guide-doubao-update' : 'guide-doubao-upload', args: { path: zip }, path: zip });
    }
    steps.push({ code: 'guide-doubao-use' }, { code: 'guide-doubao-runtime' }, { code: 'guide-doubao-comments' });
    if (state !== 'absent') steps.push({ code: 'guide-doubao-remove' });
    return steps;
  },
};

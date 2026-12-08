/**
 * What the Doubao Work plugin's launcher does (`launcher.ts` runs {@link main}; esbuild bundles both into the light
 * skill's `scripts/open-artifacts.mjs`). Doubao Work's personal plugins carry only skills, so the plugin brings no
 * runtime of its own: the launcher finds one on this computer, or downloads the one it was built with, and runs it.
 *
 * Which runtime: the highest one here (registered in `<home>/runtimes.json`, or in `<home>/runtime/<version>/`) whose
 * version is at least {@link RUNTIME_VERSION} (the skill was rendered by that version, and an older runtime may not
 * know what it says) and whose protocols meet this build's, within the person's `runtime.pin`.
 *
 * None: it downloads exactly {@link RUNTIME_VERSION} of `@openartifactsai/cli`, never the latest, and never changes the
 * pin. That is the runtime the plugin stands for, fetched late; the person chose it when they installed the plugin, so
 * an agent session may fetch it (unlike `open-artifacts runtime update`). The registry is the one named for Open
 * Artifacts (`$OPEN_ARTIFACTS_REGISTRY`, `settings.json` `runtime.registry`), else npm's own configuration (Doubao Work
 * names a mirror through its global npmrc), then `https://registry.npmjs.org/` when that one lacks the version. The
 * download is verified (sha512) and unpacked by `runtime-download.ts`, the daemon's own installer. Refused when the
 * machine turns runtime downloads off, with how to install one by hand.
 *
 * Then it runs the runtime's `scripts/open-artifacts.mjs` with the same arguments, as harness `doubao` (unless one is
 * named) with this skill as the plugin folder (never taken for a workspace), and passes its exit code on. The
 * environment is this one, less Doubao Work's own credentials (`DOUBAO_*` names with TOKEN, KEY or SECRET in them):
 * their values are never read, only their names.
 *
 * `runtime-path` prints which runtime would run, without downloading or starting anything.
 */

import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compareVersions, rankRuntimes, readRuntimePin, runtimeCandidates, runtimeEnv, runtimeInfo, satisfies, type RuntimeCandidate } from '@openartifactsai/harness-kit';
import { resolveHome } from '@openartifactsai/harness-kit/legacy';
import { PROTOCOL_MAX, PROTOCOL_MIN, type ProtocolRange } from '@openartifactsai/protocol';
import { DEFAULT_REGISTRY, RUNTIME_PACKAGE, fetchPackument, installVersion, machineOff, npmRegistryUrl, removeStaleStaging, withSlash, type PackageVersion } from '@openartifactsai/daemon/runtime-download';
import daemonPackage from '../../../packages/daemon/package.json' with { type: 'json' };

/** The runtime version this launcher was built with: the plugin's version, and the one it downloads. */
export const RUNTIME_VERSION: string = (daemonPackage as { version: string }).version;

/** The Harness API versions this build speaks: a runtime must meet them. */
export const LAUNCHER_PROTOCOLS: ProtocolRange = { min: PROTOCOL_MIN, max: PROTOCOL_MAX };

/** The read-only subcommand: which runtime runs. */
export const RUNTIME_PATH_COMMAND = 'runtime-path';

/** How long the tarball's download may take (a slow connection, tens of MB). */
const DOWNLOAD_TIMEOUT_MS = 15 * 60_000;

/** A Doubao Work credential's name: never read, never passed on. */
const DOUBAO_SECRET = /^DOUBAO_.*(TOKEN|KEY|SECRET)/i;

/** What {@link findRuntime} found. */
export interface RuntimeChoice {
  /** The runtime to run, or `null`. */
  chosen: RuntimeCandidate | null;
  /** Every runtime here (any version), for {@link childEnv}. */
  candidates: RuntimeCandidate[];
  /** The person's pin, when they set one. */
  pin: string | null;
  /** Whether the pin keeps out every version from `version` on (so downloading `version` would not do either). */
  pinBlocks: boolean;
}

/**
 * The runtime to run for a skill rendered by `version`: the highest one in `home` at `version` or later whose
 * protocols meet `protocols`, within the person's pin.
 */
export function findRuntime(home: string, options: { version?: string; protocols?: ProtocolRange } = {}): RuntimeChoice {
  const version = options.version ?? RUNTIME_VERSION;
  const candidates = runtimeCandidates(home);
  const pin = readRuntimePin(home);
  const recent = candidates.filter((c) => compareVersions(c.version, version) >= 0);
  const allowed = pin ? recent.filter((c) => satisfies(c.version, pin)) : recent;
  const chosen = rankRuntimes(allowed, { protocols: options.protocols ?? LAUNCHER_PROTOCOLS })[0] ?? null;
  return { chosen, candidates, pin, pinBlocks: !chosen && !!pin && !satisfies(version, pin) };
}

/** A JSON file's content, or `null`. */
function readJson(file: string): unknown {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

/**
 * The registries to download from, in order: the one named for Open Artifacts (`$OPEN_ARTIFACTS_REGISTRY`, then
 * `settings.json` `runtime.registry`) alone; otherwise npm's configured one, then `https://registry.npmjs.org/` when it
 * is another.
 */
export function registriesFor(env: NodeJS.ProcessEnv, home: string): string[] {
  const saved = (readJson(join(home, 'settings.json')) as { runtime?: { registry?: unknown } } | null)?.runtime?.registry;
  const named = env.OPEN_ARTIFACTS_REGISTRY || (typeof saved === 'string' && saved ? saved : '');
  const first = withSlash(npmRegistryUrl(env, named || null));
  return named || first === DEFAULT_REGISTRY ? [first] : [first, DEFAULT_REGISTRY];
}

/** An error's message. */
const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** An error's code (`OpenArtifactsError`'s), or `''`. */
const codeOf = (error: unknown): string => String((error as { code?: unknown } | null)?.code ?? '');

/** Megabytes, rounded. */
const mb = (bytes: number): string => `${Math.max(1, Math.round(bytes / 1_000_000))} MB`;

/** The host of a registry address, for messages. */
const hostOf = (registry: string): string => {
  try {
    return new URL(registry).host;
  } catch {
    return registry;
  }
};

/** What {@link downloadRuntime} takes. */
export interface DownloadOptions {
  home: string;
  version?: string;
  registries: readonly string[];
  /** One line for the agent to read (stderr). */
  say: (line: string) => void;
  timeoutMs?: number;
}

/**
 * Downloads `version` into `<home>/runtime/<version>/` from the first registry that has it (a registry that cannot be
 * reached, answers 404 or lacks the version gives way to the next; a download that fails its checks does not) and
 * returns the folder. Writes how it goes through `say`. Throws when none has it or the install fails.
 */
export async function downloadRuntime(options: DownloadOptions): Promise<string> {
  const version = options.version ?? RUNTIME_VERSION;
  const { home, say } = options;
  removeStaleStaging(home, version);
  let manifest: PackageVersion | undefined;
  let registry = '';
  const misses: string[] = [];
  for (const [i, address] of options.registries.entries()) {
    const next = options.registries[i + 1];
    try {
      manifest = (await fetchPackument(address)).versions?.[version];
      if (manifest) {
        registry = address;
        break;
      }
      misses.push(`${hostOf(address)} 上还没有 ${version}`);
    } catch (error) {
      const code = codeOf(error);
      if (code !== 'not_found' && code !== 'download_failed') throw error;
      misses.push(`${hostOf(address)}：${messageOf(error)}`);
    }
    if (next) say(`open-artifacts: ${misses.at(-1)}，改从 ${hostOf(next)} 下载。`);
  }
  if (!manifest) throw new Error(`找不到 ${RUNTIME_PACKAGE}@${version}（${misses.join('；')}）`);
  let shown = -1;
  const dir = await installVersion(manifest, registry, {
    home,
    timeoutMs: options.timeoutMs ?? DOWNLOAD_TIMEOUT_MS,
    progress: (received, total) => {
      if (shown < 0) {
        say(`open-artifacts: 第一次使用，正在下载 Open Artifacts 运行时 ${version}${total ? `（约 ${mb(total)}` : '（'}，来自 ${hostOf(registry)}）……`);
        shown = 0;
        return;
      }
      // Every tenth of the way (every 10 MB when the size is not known).
      const step = total ? Math.floor((received / total) * 10) : Math.floor(received / 10_000_000);
      if (step <= shown) return;
      shown = step;
      say(total ? `open-artifacts: 已下载 ${step * 10}%（${mb(received)} / ${mb(total)}）` : `open-artifacts: 已下载 ${mb(received)}`);
    },
  });
  say(`open-artifacts: Open Artifacts 运行时 ${version} 已装好（sha512 已核对）：${dir}`);
  return dir;
}

/**
 * The environment for the runtime: this one without Doubao Work's credentials and without variables that point into
 * another runtime's folder, as harness `doubao` unless one is named, with `skillDir` as the plugin folder.
 */
export function childEnv(env: NodeJS.ProcessEnv, chosen: RuntimeCandidate, candidates: readonly RuntimeCandidate[], skillDir: string): NodeJS.ProcessEnv {
  const out = runtimeEnv(env, chosen, candidates);
  for (const name of Object.keys(out)) if (DOUBAO_SECRET.test(name)) delete out[name];
  out.OPEN_ARTIFACTS_HARNESS ||= env.OPEN_ARTIFACT_HARNESS || 'doubao';
  out.OPEN_ARTIFACTS_PLUGIN_DIR = skillDir;
  return out;
}

/** How to install a runtime by hand, for when this launcher may not. */
function byHand(version: string): string {
  return (
    `请用户自己安装：装 Open Artifacts Desktop（https://github.com/openartifactsai/open-artifacts/releases），` +
    `或者在终端里运行 npm install -g ${RUNTIME_PACKAGE}@${version}，再运行 open-artifacts daemon restart。`
  );
}

/** What {@link main} takes besides the arguments. */
export interface MainOptions {
  env?: NodeJS.ProcessEnv;
  /** This skill's folder (the one holding SKILL.md and `scripts/`). */
  skillDir: string;
  /** Where lines for the agent go (default stderr) and the `runtime-path` answer (default stdout). */
  say?: (line: string) => void;
  out?: (text: string) => void;
}

/** The runtime to run, downloading it when none is here: its entry and the candidates, or an exit code. */
async function runtimeToRun(home: string, env: NodeJS.ProcessEnv, say: (line: string) => void): Promise<{ chosen: RuntimeCandidate; candidates: RuntimeCandidate[] } | number> {
  const found = findRuntime(home);
  if (found.chosen) return { chosen: found.chosen, candidates: found.candidates };
  if (found.pinBlocks) {
    say(
      `open-artifacts: settings.json 里的 runtime.pin（${found.pin}）不包含 ${RUNTIME_VERSION} 或更新的版本，而这个插件至少要 ${RUNTIME_VERSION}。` +
        `请用户在终端里运行 open-artifacts runtime pin --clear（或改成包含 ${RUNTIME_VERSION} 的范围）。`,
    );
    return 1;
  }
  const off = machineOff(env);
  if (off) {
    say(`open-artifacts: 本机没有 Open Artifacts 运行时 ${RUNTIME_VERSION} 或更新的版本，而这台电脑关掉了运行时下载（${off}）。${byHand(RUNTIME_VERSION)}`);
    return 1;
  }
  let dir: string;
  try {
    dir = await downloadRuntime({ home, registries: registriesFor(env, home), say });
  } catch (error) {
    say(`open-artifacts: 没能下载 Open Artifacts 运行时 ${RUNTIME_VERSION}：${messageOf(error)}。没有留下半截文件，再运行一次命令会重新下载。还是不行的话，${byHand(RUNTIME_VERSION)}`);
    return 1;
  }
  const again = findRuntime(home);
  if (again.chosen) return { chosen: again.chosen, candidates: again.candidates };
  const info = runtimeInfo(dir);
  say(`open-artifacts: 下载的运行时 ${dir}${info ? `（${info.version ?? '版本不明'}）` : ''}不能用（版本或协议不符）。${byHand(RUNTIME_VERSION)}`);
  return 1;
}

/** Runs `bin` with Node, passing stdio, signals and the exit code through. */
function run(bin: string, args: readonly string[], env: NodeJS.ProcessEnv): Promise<number> {
  return new Promise((resolveExit) => {
    const child = spawn(process.execPath, [bin, ...args], { stdio: 'inherit', env });
    const forward = (signal: NodeJS.Signals): void => {
      child.kill(signal);
    };
    const signals = (['SIGINT', 'SIGTERM', 'SIGHUP'] as const).filter((signal) => process.platform !== 'win32' || signal !== 'SIGHUP');
    for (const signal of signals) process.on(signal, forward);
    const done = (code: number): void => {
      for (const signal of signals) process.off(signal, forward);
      resolveExit(code);
    };
    child.on('error', (error) => {
      process.stderr.write(`open-artifacts: 不能启动 ${bin}：${error.message}\n`);
      done(1);
    });
    child.on('exit', (code, signal) => done(code ?? (signal ? 128 + signalNumber(signal) : 1)));
  });
}

/** A signal's number, for the exit code of a child it ended (128 + n, as a shell says it). */
function signalNumber(signal: NodeJS.Signals): number {
  const numbers: Partial<Record<NodeJS.Signals, number>> = { SIGHUP: 1, SIGINT: 2, SIGKILL: 9, SIGTERM: 15 };
  return numbers[signal] ?? 1;
}

/** The launcher: `runtime-path`, or the runtime's command line with these arguments. Resolves to the exit code. */
export async function main(args: readonly string[], options: MainOptions): Promise<number> {
  const env = options.env ?? process.env;
  const say = options.say ?? ((line: string) => void process.stderr.write(`${line}\n`));
  const out = options.out ?? ((text: string) => void process.stdout.write(text));
  const home = resolveHome({ env });
  if (args[0] === RUNTIME_PATH_COMMAND) {
    const found = findRuntime(home);
    const off = machineOff(env);
    const answer = {
      runtime: found.chosen?.dir ?? null,
      entry: found.chosen?.bin ?? null,
      version: found.chosen?.version ?? null,
      source: found.chosen?.source ?? null,
      required: RUNTIME_VERSION,
      home,
      pin: found.pin,
      ...(found.chosen ? {} : { download: found.pinBlocks ? 'refused: the pin keeps it out' : off ? `off (${off})` : `on first use: ${registriesFor(env, home).join(', then ')}` }),
    };
    out(`${JSON.stringify(answer, null, 2)}\n`);
    return 0;
  }
  const picked = await runtimeToRun(home, env, say);
  if (typeof picked === 'number') return picked;
  return run(picked.chosen.bin, args, childEnv(env, picked.chosen, picked.candidates, options.skillDir));
}

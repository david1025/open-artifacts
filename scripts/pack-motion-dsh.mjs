#!/usr/bin/env node
// Pack exactly the built DSH plugin. No registry publication or independent Skill distribution.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
const repo = resolve(import.meta.dirname, '..');
const plugin = join(repo, 'plugins/dsh');
const out = join(repo, 'dist', 'release');
mkdirSync(out, { recursive: true });
const npmArgs = ['pack', '--json', '--ignore-scripts', '--pack-destination', out];
const npm = process.env.npm_execpath;
const packed = JSON.parse(execFileSync(npm ? process.execPath : (process.platform === 'win32' ? 'npm.cmd' : 'npm'), npm ? [npm, ...npmArgs] : npmArgs, { cwd: plugin, encoding: 'utf8' }))[0];
assert.equal(packed.name, 'dsh-open-motion');
const files = new Set(packed.files.map(f => f.path));
for (const path of ['package.json','lib/index.js','lib/client.js','cordis.patch.yml','locale/zh.json','locale/en.json','vendor/runtime.json','vendor/open-artifacts.mjs','vendor/type-server/cli.mjs','vendor/artifact-types/motion/SKILL.md','vendor/artifact-types/motion/reference/studio-quality.md','vendor/artifact-types/motion/reference/asset-library.md','vendor/artifact-types/motion/reference/dsh-integration.md','scripts/open-artifacts.mjs','skills/open-motion/SKILL.md','NOTICE','LICENSE']) assert.ok(files.has(path), 'missing '+path);
assert.ok(![...files].some(p => p.startsWith('skills/open-artifacts/') || /^vendor\/artifact-types\/(?!motion\/)/.test(p)), 'non-Motion or old skill files in package');
const archive = join(out, packed.filename);
assert.ok(existsSync(archive));
const temp = mkdtempSync(join(tmpdir(), 'open-motion-package-'));
try {
  execFileSync('tar', ['-xzf', archive, '-C', temp], { stdio: 'inherit' });
  const extracted = join(temp, 'package');
  const runtime = JSON.parse(readFileSync(join(extracted, 'vendor/runtime.json'), 'utf8'));
  assert.equal(runtime.edition, 'motion-only');
  assert.equal(runtime.version, packed.version);
  execFileSync(process.execPath, [join(repo, 'scripts/verify-motion-runtime.mjs'), extracted], { stdio: 'inherit' });
} finally { rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
console.log('Verified DSH installation archive: '+archive);

// Emit provenance only after the extracted package passes the real runtime smoke.
const sha256 = createHash('sha256').update(readFileSync(archive)).digest('hex');
const commit = process.env.GITHUB_SHA || null;
if (commit !== null) assert.match(commit, /^[a-f0-9]{40}$/);
writeFileSync(join(out, 'SHA256SUMS.txt'), sha256 + '  ' + packed.filename + '\n');
writeFileSync(join(out, 'motion-build.json'), JSON.stringify({schema:1,edition:'motion-only',channel:'preview',package:packed.name,version:packed.version,archive:packed.filename,sha256,commit,runId:process.env.GITHUB_RUN_ID||null,runAttempt:process.env.GITHUB_RUN_ATTEMPT||null,runtimeSmoke:'passed',hostAcceptance:'not-verified'},null,2)+'\n');

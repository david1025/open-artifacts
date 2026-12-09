#!/usr/bin/env node
// Smoke test the two built distributions using isolated homes, not the user's daemon.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const repo = resolve(import.meta.dirname, '..');
for (const relative of ['plugins/dsh', 'skills/open-artifacts']) {
  const root = join(repo, relative);
  const vendor = join(root, 'vendor');
  assert.deepEqual(readdirSync(join(vendor, 'artifact-types')), ['motion']);
  assert.deepEqual(readdirSync(join(vendor, 'type-server', 'editors')), ['motion']);
  assert.equal(JSON.parse(readFileSync(join(vendor, 'runtime.json'), 'utf8')).edition, 'motion-only');
  const home = mkdtempSync(join(tmpdir(), 'open-motion-smoke-'));
  const env = { ...process.env, OPEN_MOTION_HOME: home, OPEN_ARTIFACTS_RELEASE_NOTES: 'off', OPEN_ARTIFACTS_HOME_WORKSPACE: join(home, 'workspace'), OPEN_ARTIFACTS_APP_HOME: home };
  const cli = (...args) => execFileSync(process.execPath, [join(root, 'scripts', 'open-artifacts.mjs'), ...args], { env, encoding: 'utf8', timeout: 60000 });
  try {
    const catalog = JSON.parse(cli('artifact', JSON.stringify({ action: 'list', scope: 'types' })));
    assert.deepEqual(catalog.types.map((type) => type.id), ['motion']);
    assert.equal(catalog.types[0].runnable, true);
    const skill = JSON.parse(cli('skill', 'render', '--json'));
    assert.match(skill.body, /Motion video studio/);
    assert.doesNotMatch(skill.body, /A new type:|built-in types are.*design/);
    console.log(relative + ': isolated daemon, Motion type and video skill verified');
  } finally {
    try { cli('daemon', 'stop'); } finally { rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
  }
}

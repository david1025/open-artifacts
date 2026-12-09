#!/usr/bin/env node
// Smoke test the DSH package, optionally from an extracted tarball.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { NON_MOTION_SERVER_ASSETS } from './vendor-types.mjs';

const repo = resolve(import.meta.dirname, '..');
for (const root of [resolve(process.argv[2] || join(repo, 'plugins/dsh'))]) {
  const relative = root;
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.name, 'dsh-open-motion');
  assert.ok(existsSync(join(root, 'lib', 'index.js')));
  assert.ok(existsSync(join(root, 'lib', 'client.js')));
  assert.match(readFileSync(join(root, 'skills', 'open-motion', 'SKILL.md'), 'utf8'), /name: open-motion/);
  const vendor = join(root, 'vendor');
  assert.deepEqual(readdirSync(join(vendor, 'artifact-types')), ['motion']);
  assert.deepEqual(readdirSync(join(vendor, 'type-server', 'editors')), ['motion']);
  assert.equal(JSON.parse(readFileSync(join(vendor, 'runtime.json'), 'utf8')).edition, 'motion-only');
  for (const name of NON_MOTION_SERVER_ASSETS) assert.equal(existsSync(join(vendor, 'type-server', name)), false, name);
  const home = mkdtempSync(join(tmpdir(), 'open-motion-smoke-'));
  const env = { ...process.env, OPEN_MOTION_HOME: home, OPEN_MOTION_WORKSPACE: join(home, 'workspace'), OPEN_ARTIFACTS_RELEASE_NOTES: 'off', OPEN_ARTIFACTS_HOME_WORKSPACE: join(home, 'workspace'), OPEN_ARTIFACTS_APP_HOME: home };
  const cli = (...args) => execFileSync(process.execPath, [join(root, 'scripts', 'open-artifacts.mjs'), ...args], { env, encoding: 'utf8', timeout: 60000 });
  const typeCli = (...args) => execFileSync(process.execPath, [join(vendor, 'type-server', 'cli.mjs'), ...args], {
    env: { ...env, OPEN_ARTIFACTS_TYPE_SERVER_HOME: join(home, 'type-server') }, encoding: 'utf8', timeout: 60000,
  });
  try {
    const catalog = JSON.parse(cli('artifact', JSON.stringify({ action: 'list', scope: 'types' })));
    assert.deepEqual(catalog.types.map((type) => type.id), ['motion']);
    assert.equal(catalog.types[0].runnable, true);
    const skill = JSON.parse(cli('skill', 'render', '--command', 'open-motion', '--harness', 'dsh', '--json'));
    assert.equal(skill.name, 'open-motion');
    assert.match(skill.body, /Motion video studio/);
    assert.doesNotMatch(skill.body, /A new type:|built-in types are.*design/);
    // Test the actual shared type server, not only the daemon's type catalog.
    assert.throws(() => typeCli('open', join(home, 'not-a-sheet'), '--type', 'sheets'), /motion/i);
    const film = join(home, 'film');
    const opened = JSON.parse(typeCli('open', film, '--type', 'motion', '--title', 'Smoke film', '--json'));
    assert.ok(opened.url);
    assert.ok(existsSync(join(film, 'db', 'film', 'meta.json')));
    const page = await fetch(opened.url);
    assert.equal(page.status, 200);
    await page.text();
    console.log(relative + ': isolated daemon, Motion-only type server, real film and video skill verified');
  } finally {
    try { typeCli('stop'); } finally {
      try { cli('daemon', 'stop'); } finally { rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
    }
  }
}

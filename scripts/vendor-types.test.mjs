/**
 * `scripts/vendor-types.mjs`: completeness checks for `dist/server/` and `skills/open-artifacts/vendor/`.
 *
 * Run: node --test scripts/vendor-types.test.mjs
 */
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  assertSkillVendorComplete,
  missingSkillVendorFiles,
  missingTypeServerFiles,
  readBuiltinTypeIds,
  selectBuildTypeIds,
  requiredTypeServerEntries,
  NON_MOTION_SERVER_ASSETS,
  serverTypeIds,
  vendorTypes,
} from './vendor-types.mjs';
import { requiredAgentPluginEntries } from './plugin-wrappers.mjs';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dirs = [];

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function touch(file, text = '') {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

/** Creates a minimal fake repo layout with `artifact-types/`, `packages/protocol/src/type-authoring.ts` and `dist/server/`. */
function makeFakeRepo({ builtEditors = ['design', 'whiteboard', 'motion'] } = {}) {
  const repo = mkdtempSync(join(tmpdir(), 'oa-vendor-types-'));
  dirs.push(repo);
  const types = ['design', 'whiteboard', 'motion', 'page'];
  touch(
    join(repo, 'packages', 'protocol', 'src', 'type-authoring.ts'),
    `export const BUILTIN_TYPE_IDS: readonly string[] = Object.freeze(${JSON.stringify(types)});\n`,
  );
  for (const type of types) {
    const manifest = type === 'page' ? { openArtifacts: { style: 'page' } } : { openArtifacts: { style: 'db' } };
    touch(join(repo, 'artifact-types', type, 'artifact-type.json'), JSON.stringify(manifest));
  }
  const server = join(repo, 'dist', 'server');
  for (const entry of requiredTypeServerEntries(builtEditors)) {
    if (entry.kind === 'dir') mkdirSync(join(server, entry.path), { recursive: true });
    else touch(join(server, entry.path), 'ok');
  }
  return { repo, types, server };
}

describe('vendor-types completeness checks', () => {
  it('does not retain removed design, slide or artboard workspaces', () => {
    for (const name of ["design-core","slides-core","dc","canvas-engine","wasm-canvas","export-kit","docs-core","sheets-core","wasm-sheets"]) {
      assert.equal(existsSync(join(REPO, 'packages', name)), false, name);
    }
  });

  it('does not retain the removed Sheets engine in the Cloudflare build', () => {
    assert.equal(existsSync(join(REPO, 'packages/host-cloudflare/src/wasm/sheets.ts')), false);
    const source = readFileSync(join(REPO, 'deploy/cloudflare/build.mjs'), 'utf8');
    assert.doesNotMatch(source, /wasm-sheets|sheets\.wasm|wasm\/sheets\.ts/);
  });

  it('the fork registers only the Motion built-in type', () => {
    assert.deepEqual(readBuiltinTypeIds(REPO), ['motion']);
    assert.deepEqual(serverTypeIds(REPO), ['motion']);
    assert.deepEqual(selectBuildTypeIds(REPO, []), ['motion']);
  });

  it('motion-only builds select only Motion and remove stale vendored types and editors', () => {
    const { repo, types } = makeFakeRepo();
    const vendor = join(repo, 'vendor');
    assert.deepEqual(selectBuildTypeIds(repo, []), ['motion']);
    assert.deepEqual(selectBuildTypeIds(repo, ['--motion-only']), ['motion']);
    vendorTypes({ repo, vendor, types });
    assert.equal(existsSync(join(vendor, 'artifact-types', 'design')), true);
    vendorTypes({ repo, vendor, types: selectBuildTypeIds(repo, ['--motion-only']) });
    assert.equal(existsSync(join(vendor, 'artifact-types', 'motion', 'artifact-type.json')), true);
    assert.equal(existsSync(join(vendor, 'type-server', 'editors', 'motion', 'index.html')), true);
    for (const name of NON_MOTION_SERVER_ASSETS) {
      assert.equal(existsSync(join(vendor, 'type-server', name)), false);
    }
    assert.deepEqual(missingTypeServerFiles(join(vendor, 'type-server'), ['motion']), []);
    for (const id of ['design', 'whiteboard', 'page']) {
      assert.equal(existsSync(join(vendor, 'artifact-types', id)), false);
      assert.equal(existsSync(join(vendor, 'type-server', 'editors', id)), false);
    }
  });

  it('refuses a partial dist/server/ missing any built-in editor (e.g. interrupted build)', () => {
    const { repo, types } = makeFakeRepo({ builtEditors: ['design', 'whiteboard'] });
    const vendor = join(repo, 'skills', 'open-artifacts', 'vendor');
    assert.deepEqual(missingTypeServerFiles(join(repo, 'dist', 'server'), ['design', 'whiteboard', 'motion']), ['editors/motion/index.html']);
    assert.throws(
      () => vendorTypes({ repo, vendor, types }),
      /incomplete \(missing editors\/motion\/index\.html\)/,
    );
    assert.equal(existsSync(join(vendor, 'type-server')), false);
  });

  it('vendors a complete dist/server/ and creates shims for server-backed types only', () => {
    const { repo, types } = makeFakeRepo({ builtEditors: ['design', 'whiteboard', 'motion'] });
    const skill = join(repo, 'skills', 'open-artifacts');
    const vendor = join(skill, 'vendor');
    vendorTypes({ repo, vendor, types });
    assert.equal(existsSync(join(vendor, 'type-server', 'editors', 'motion', 'index.html')), true);
    assert.equal(existsSync(join(vendor, 'artifact-types', 'motion', 'scripts', 'cli.mjs')), true);
    assert.equal(existsSync(join(vendor, 'artifact-types', 'page', 'scripts', 'cli.mjs')), false);

    // Populate the rest of the skill vendor files and confirm completeness check passes.
    touch(join(skill, 'scripts', 'open-artifacts.mjs'));
    touch(join(vendor, 'open-artifacts.mjs'));
    touch(join(vendor, 'runtime.json'), '{}');
    touch(join(vendor, 'CHANGELOG.md'), '# Changelog\n');
    touch(join(vendor, 'shell', 'index.html'));
    touch(join(vendor, 'home', 'index.html'));
    touch(join(vendor, 'frame-host', 'frame-host.mjs'));
    mkdirSync(join(vendor, 'harnesses'), { recursive: true });
    // The agent apps' plugins without the skill (scripts/plugin-wrappers.mjs), which the `agents` command assembles.
    for (const path of requiredAgentPluginEntries()) mkdirSync(join(skill, path), { recursive: true });
    // The old entry and bundle (scripts/legacy-runtime.mjs) are part of a whole runtime folder.
    assert.deepEqual(missingSkillVendorFiles(skill, { repo, types }), ['scripts/open-artifact.mjs', 'vendor/open-artifact.mjs']);
    touch(join(skill, 'scripts', 'open-artifact.mjs'));
    touch(join(vendor, 'open-artifact.mjs'));
    assert.deepEqual(missingSkillVendorFiles(skill, { repo, types }), []);
    assert.doesNotThrow(() => assertSkillVendorComplete(skill, { repo, types, label: 'test' }));

    // Removing one editor page must fail the downstream packaging check.
    rmSync(join(vendor, 'type-server', 'editors', 'motion', 'index.html'));
    assert.throws(
      () => assertSkillVendorComplete(skill, { repo, types, label: 'plugins build' }),
      /plugins build:.*missing vendor\/type-server\/editors\/motion\/index\.html/,
    );
  });
});

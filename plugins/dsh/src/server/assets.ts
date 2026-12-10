import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, existsSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync, statSync } from 'node:fs';
import { extname, isAbsolute, join, resolve } from 'node:path';
import { homedir } from 'node:os';
import { ASSET_PATHS, MAX_ASSET_BYTES, type StudioAsset, type AssetKind, type AssetInspection } from '../shared/assets.ts';
import type { DshRoute } from './dsh.ts';

export class AssetError extends Error {
  readonly status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = 'AssetError';
    this.status = status;
  }
}

const types: Record<string, { mime: string; kind: AssetKind; valid: (b: Buffer) => boolean }> = {
  png: { mime: 'image/png', kind: 'image', valid: b => b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) },
  jpg: { mime: 'image/jpeg', kind: 'image', valid: b => b[0] === 255 && b[1] === 216 && b[2] === 255 },
  webp: { mime: 'image/webp', kind: 'image', valid: b => b.toString('ascii',0,4) === 'RIFF' && b.toString('ascii',8,12) === 'WEBP' },
  gif: { mime: 'image/gif', kind: 'image', valid: b => ['GIF87a','GIF89a'].includes(b.toString('ascii',0,6)) },
  mp4: { mime: 'video/mp4', kind: 'video', valid: b => b.toString('ascii',4,8) === 'ftyp' },
  webm: { mime: 'video/webm', kind: 'video', valid: b => b.subarray(0,4).equals(Buffer.from([26,69,223,163])) },
  wav: { mime: 'audio/wav', kind: 'audio', valid: b => b.toString('ascii',0,4) === 'RIFF' && b.toString('ascii',8,12) === 'WAVE' },
  mp3: { mime: 'audio/mpeg', kind: 'audio', valid: b => b.toString('ascii',0,3) === 'ID3' || (b[0] === 255 && (b[1] & 224) === 224) },
  woff: { mime: 'font/woff', kind: 'font', valid: b => b.toString('ascii',0,4) === 'wOFF' },
  woff2: { mime: 'font/woff2', kind: 'font', valid: b => b.toString('ascii',0,4) === 'wOF2' },
  ttf: { mime: 'font/ttf', kind: 'font', valid: b => b.subarray(0,4).equals(Buffer.from([0,1,0,0])) },
  otf: { mime: 'font/otf', kind: 'font', valid: b => b.toString('ascii',0,4) === 'OTTO' },
};
const validId = /^[a-f0-9]{64}$/;
const maxCount = 1000;
const maxTotal = 1_000_000_000;
function safeName(name: unknown): string {
  if (typeof name !== 'string' || !name.trim() || name.length > 200 || /[\\/\u0000-\u001f\u007f]/.test(name) || name === '.' || name === '..') throw new AssetError('Invalid asset filename.');
  return name.trim();
}
function extension(name: string): string {
  const ext = extname(name).slice(1).toLowerCase();
  return ext === 'jpeg' ? 'jpg' : ext;
}
function atomic(path: string, value: string | Buffer): void {
  const temp = path + '.' + randomUUID() + '.tmp';
  try { writeFileSync(temp, value, { flag: 'wx', mode: 0o600 }); renameSync(temp, path); }
  finally { rmSync(temp, { force: true }); }
}

/** A content-addressed local library. Only validated IDs can address its files.
 * Archived entries remain on disk; copies already imported into films are independent.
 * Mutations run synchronously in the plugin process to avoid lost updates within one host.
 */
export class AssetLibrary {
  readonly root: string;
  constructor(root = join(process.env.OPEN_MOTION_HOME || join(homedir(), '.agents', 'open-motion'), 'assets')) {
    this.root = resolve(root);
  }
  private meta(id: string): string {
    if (typeof id !== 'string' || !validId.test(id)) throw new AssetError('Invalid asset ID.');
    return join(this.root, id + '.json');
  }
  get(id: string, allowArchived = false): StudioAsset {
    const path = this.meta(id);
    if (!existsSync(path)) throw new AssetError('Asset not found.', 404);
    const stored = JSON.parse(readFileSync(path, 'utf8')) as Partial<StudioAsset>;
    // Fill fields introduced after the original asset index format; existing libraries remain readable.
    const inspections: AssetInspection[] = ['visual','video-contact-sheet','audio-metadata','font-metadata'];
    const asset: StudioAsset = {
      ...(stored as StudioAsset),
      description: typeof stored.description === 'string' ? stored.description : '',
      aiAnalysis: typeof stored.aiAnalysis === 'string' ? stored.aiAnalysis : '',
      aiSuggestedUses: typeof stored.aiSuggestedUses === 'string' ? stored.aiSuggestedUses : '',
      aiInspection: inspections.includes(stored.aiInspection as AssetInspection) ? stored.aiInspection as AssetInspection : null,
      analyzedAt: typeof stored.analyzedAt === 'string' ? stored.analyzedAt : null,
    };
    if (asset.id !== id || !Object.hasOwn(types, extension(safeName(asset.name))) || types[extension(asset.name)].mime !== asset.mime) throw new AssetError('Asset index is damaged.', 500);
    if (asset.archived && !allowArchived) throw new AssetError('Asset is archived.', 404);
    return asset;
  }
  private save(asset: StudioAsset): void { atomic(this.meta(asset.id), JSON.stringify(asset, null, 2)); }
  list(options: { query?: string; kind?: string; project?: string; archived?: boolean; recent?: boolean } = {}): StudioAsset[] {
    if (!existsSync(this.root)) return [];
    const q = (options.query || '').trim().toLowerCase();
    return readdirSync(this.root).filter(f => /^[a-f0-9]{64}\.json$/.test(f)).map(f => this.get(f.slice(0,-5), true))
      .filter(a => a.archived === !!options.archived && (!q || (a.name+' '+a.mime+' '+a.id+' '+a.description+' '+a.aiAnalysis+' '+a.aiSuggestedUses).toLowerCase().includes(q)) &&
        (!options.kind || a.kind === options.kind) && (!options.project || a.projects.includes(options.project)) && (!options.recent || a.lastUsedAt))
      .sort((a,b) => (options.recent ? (b.lastUsedAt || '') : b.createdAt).localeCompare(options.recent ? (a.lastUsedAt || '') : a.createdAt) || a.id.localeCompare(b.id));
  }
  put(filename: unknown, bytes: Buffer): StudioAsset {
    const name = safeName(filename);
    const ext = extension(name);
    const type = Object.hasOwn(types, ext) ? types[ext] : undefined;
    if (!type || !Object.hasOwn(types, ext)) throw new AssetError('Unsupported file type. Use raster images, MP4/WebM, MP3/WAV or fonts.');
    if (bytes.length < 4 || bytes.length > MAX_ASSET_BYTES) throw new AssetError('File is empty or exceeds 20 MB.', 413);
    if (!type.valid(bytes)) throw new AssetError('File signature does not match its extension.');
    const id = createHash('sha256').update(type.mime).update('\0').update(bytes).digest('hex');
    if (existsSync(this.meta(id))) {
      const existing = this.get(id, true);
      if (existing.archived) { existing.archived = false; this.save(existing); }
      return existing;
    }
    const all = [...this.list(), ...this.list({ archived: true })];
    if (all.length >= maxCount || all.reduce((n,a) => n+a.bytes,0)+bytes.length > maxTotal) throw new AssetError('Asset library quota reached (1 GB / 1000 assets).', 413);
    mkdirSync(this.root, { recursive: true, mode: 0o700 });
    const asset: StudioAsset = { id, name, mime: type.mime, kind: type.kind, bytes: bytes.length, createdAt: new Date().toISOString(), lastUsedAt: null, projects: [], archived: false, description: '', aiAnalysis: '', aiSuggestedUses: '', aiInspection: null, analyzedAt: null };
    atomic(this.file(asset), bytes);
    this.save(asset);
    return asset;
  }
  private file(asset: StudioAsset): string { return join(this.root, asset.id + '.' + extension(asset.name)); }
  bytes(id: string): { asset: StudioAsset; bytes: Buffer } {
    const asset = this.get(id);
    const bytes = readFileSync(this.file(asset));
    if (bytes.length !== asset.bytes || createHash('sha256').update(asset.mime).update('\0').update(bytes).digest('hex') !== id) throw new AssetError('Asset content is damaged.', 500);
    return { asset, bytes };
  }
  describe(id: string, description: unknown): StudioAsset {
    if (typeof description !== 'string' || description.length > 1000) throw new AssetError('Asset description must be 1000 characters or fewer.');
    const asset = this.get(id, true);
    asset.description = description.trim();
    this.save(asset);
    return asset;
  }
  annotate(id: string, analysis: unknown, suggestedUses: unknown, inspection: unknown): StudioAsset {
    const inspections: AssetInspection[] = ['visual','video-contact-sheet','audio-metadata','font-metadata'];
    if (typeof analysis !== 'string' || !analysis.trim() || analysis.length > 4000) throw new AssetError('A verified asset analysis of 1–4000 characters is required.');
    if (typeof suggestedUses !== 'string' || suggestedUses.length > 1600) throw new AssetError('Suggested uses must be 1600 characters or fewer.');
    if (!inspections.includes(inspection as AssetInspection)) throw new AssetError('A valid inspection method is required.');
    const asset = this.get(id);
    asset.aiAnalysis = analysis.trim();
    asset.aiSuggestedUses = suggestedUses.trim();
    asset.aiInspection = inspection as AssetInspection;
    asset.analyzedAt = new Date().toISOString();
    this.save(asset);
    return asset;
  }
  archive(id: string, archived: boolean): StudioAsset {
    const a = this.get(id,true); a.archived = archived; this.save(a); return a;
  }
  used(id: string, project: string): StudioAsset {
    const a = this.get(id,true);
    a.lastUsedAt = new Date().toISOString();
    if (!a.projects.includes(project)) a.projects.push(project);
    this.save(a);
    return a;
  }
}

export function registerAssetRoutes(routes: { register(route: DshRoute): unknown }, library: AssetLibrary): void {
  const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
  const route = (path: string, methods: string[], handle: (req: Request, p: URLSearchParams) => Promise<Response> | Response) => routes.register({
    path, methods, requestBody: 'buffered', async fetch(req) {
      try {
        // The DSH host handles auth. Refuse explicit cross-origin mutation requests as well.
        const origin = req.headers.get('origin');
        if (req.method === 'POST' && (req.headers.get('sec-fetch-site') === 'cross-site' || (origin && origin !== new URL(req.url).origin))) throw new AssetError('Cross-origin mutation refused.', 403);
        return await handle(req, new URL(req.url).searchParams);
      } catch (e) { return json({ error: e instanceof AssetError ? e.message : 'Asset operation failed.' }, e instanceof AssetError ? e.status : 500); }
    },
  });
  route(ASSET_PATHS.list, ['GET'], (_r,p) => json({ assets: library.list({query:p.get('q')||'',kind:p.get('kind')||'',project:p.get('project')||'',archived:p.get('archived')==='1',recent:p.get('recent')==='1'}) }));
  route(ASSET_PATHS.upload, ['POST'], async (r,p) => {
    if (Number(r.headers.get('content-length') || 0) > MAX_ASSET_BYTES) throw new AssetError('File exceeds 20 MB.',413);
    return json(library.put(p.get('name'), Buffer.from(await r.arrayBuffer())),201);
  });
  route(ASSET_PATHS.content, ['GET'], (_r,p) => {
    const { asset, bytes } = library.bytes(p.get('id')||'');
    const download = p.get('download') === '1' || asset.kind === 'font';
    return new Response(new Uint8Array(bytes), { headers: {
      'content-type': download ? 'application/octet-stream' : asset.mime,
      'content-length': String(bytes.length),
      'content-disposition': (download ? 'attachment' : 'inline') + "; filename*=UTF-8''" + encodeURIComponent(asset.name).replace(/['()]/g, c => '%' + c.charCodeAt(0).toString(16)),
      'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox",
    } });
  });
  route(ASSET_PATHS.describe, ['POST'], async r => {
    const b = await r.json() as { id?: unknown; description?: unknown };
    if (typeof b.id !== 'string' || typeof b.description !== 'string') throw new AssetError('Invalid asset description request.');
    return json(library.describe(b.id,b.description));
  });
  route(ASSET_PATHS.archive, ['POST'], async r => {
    const b = await r.json() as { id?: unknown; archived?: unknown };
    if (typeof b.id !== 'string' || typeof b.archived !== 'boolean') throw new AssetError('Invalid archive request.');
    return json(library.archive(b.id,b.archived));
  });
}

/** Agent bridge: a real upload through the existing Artifact permission/ownership checks.
 * No arbitrary paths accepted. The agent still declares the film's assets/<name> document.
 */
export async function useAsset(library: AssetLibrary, id: string, url: string, workspace: string | null, call: (args: Record<string, unknown>) => Promise<unknown>): Promise<unknown> {
  if (!/^open-artifacts:\/\/artifact\/[A-Za-z0-9_-]+$/.test(url)) throw new AssetError('An existing local Motion artifact URL is required.');
  if (!workspace || !isAbsolute(workspace) || !existsSync(workspace) || !statSync(workspace).isDirectory()) throw new AssetError('A valid DSH session workspace is required to use an asset.');
  const { asset, bytes } = library.bytes(id);
  // Stage the user-selected bytes inside the caller's own workspace. Do not bypass
  // Artifact's normal path confinement, type checks, permission or ownership checks.
  const directory = mkdtempSync(join(workspace, '.open-motion-asset-'));
  try {
    const path = join(directory, 'asset.' + extension(asset.name));
    writeFileSync(path, bytes, { flag: 'wx', mode: 0o600 });
    const result = await call({ action: 'call', url, name: 'upload', args: { file: path } });
    const value = result as { upload?: { url?: string; contentType?: string }; error?: unknown; pending?: boolean } | null;
    if (!value?.upload?.url || !value.upload.contentType || value.error || value.pending) return result;
    const used = library.used(id,url);
    return { asset: used, upload: value.upload, note: 'Upload copied into the film. Use upload.url as ref and upload.contentType as mime in a uniquely named assets/<name> document. Then inspect the actual file under <root>/_blobs/ before claiming to understand it. After inspection, save a concise verified summary and suggested scene uses with MotionAssets annotate. Audio is limited to Motion narration/voice support. Do not overwrite an unrelated existing asset.' };
  } finally { rmSync(directory, { recursive: true, force: true }); }
}

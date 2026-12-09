import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { test } from 'node:test';
import { AssetLibrary, registerAssetRoutes, useAsset } from '../src/server/assets.ts';
import { ASSET_PATHS, MAX_ASSET_BYTES } from '../src/shared/assets.ts';
import type { DshRoute } from '../src/server/dsh.ts';

const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2ioAAAAASUVORK5CYII=','base64');
function fixture(t: {after(fn:()=>void):void}) {
  const root=mkdtempSync(join(tmpdir(),'open-motion-assets-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  return {root, library:new AssetLibrary(join(root,'assets'))};
}
test('content-addressed library persists, deduplicates, filters and restores', t=>{
  const {root,library}=fixture(t);
  const a=library.put('产品截图.png',png);
  assert.equal(library.put('copy.png',png).id,a.id);
  const reopened=new AssetLibrary(join(root,'assets'));
  assert.equal(reopened.list({query:'产品',kind:'image'}).length,1);
  assert.equal(reopened.list({kind:'video'}).length,0);
  assert.deepEqual(reopened.bytes(a.id).bytes,png);
  reopened.archive(a.id,true);
  assert.equal(reopened.list().length,0);
  assert.equal(reopened.list({archived:true}).length,1);
  assert.throws(()=>reopened.bytes(a.id),/archived/i);
  reopened.archive(a.id,false);
  assert.equal(reopened.list().length,1);
});
test('rejects path traversal, unsafe active content, wrong signatures and oversize input',t=>{
  const {library}=fixture(t);
  for(const name of ['../bad.png','a/b.png','a\\b.png','bad.svg','bad.html']) assert.throws(()=>library.put(name,png));
  assert.throws(()=>library.put('bad.png',Buffer.from('not a png')));
  assert.throws(()=>library.put('large.png',Buffer.alloc(MAX_ASSET_BYTES+1)));
  assert.throws(()=>library.get('../somewhere'));
});
test('routes return typed preview and reject explicit cross-origin mutation', async t=>{
  const {library}=fixture(t);
  const routes=new Map<string,DshRoute>();
  registerAssetRoutes({register:r=>routes.set(r.path,r)},library);
  const send=(path:string,init?:RequestInit)=>routes.get(path.split('?')[0])!.fetch(new Request('http://localhost'+path,init));
  const upload=await send(ASSET_PATHS.upload+'?name=sample.png',{method:'POST',body:new Uint8Array(png)});
  assert.equal(upload.status,201);
  const a=await upload.json();
  const list=await (await send(ASSET_PATHS.list)).json();
  assert.equal(list.assets.length,1);
  assert.equal(list.assets[0].id,a.id);
  const content=await send(ASSET_PATHS.content+'?id='+a.id);
  assert.equal(content.headers.get('content-type'),'image/png');
  assert.equal(content.headers.get('x-content-type-options'),'nosniff');
  assert.deepEqual(Buffer.from(await content.arrayBuffer()),png);
  const bad=await send(ASSET_PATHS.archive,{method:'POST',headers:{origin:'https://other.invalid'},body:JSON.stringify({id:a.id,archived:true})});
  assert.equal(bad.status,403);
  const archived=await send(ASSET_PATHS.archive,{method:'POST',body:JSON.stringify({id:a.id,archived:true})});
  assert.equal(archived.status,200);
  assert.equal((await send(ASSET_PATHS.content+'?id='+a.id)).status,404);
});
test('agent stages in workspace, invokes normal upload, records actual success and cleans up',async t=>{
  const {root,library}=fixture(t);
  const a=library.put('sample.png',png);
  const project='open-artifacts://artifact/a1';
  let staged='';
  const result=await useAsset(library,a.id,project,root,async args=>{
    assert.equal(args.name,'upload');
    assert.equal(args.url,project);
    staged=(args.args as {file:string}).file;
    assert.ok(staged.startsWith(join(root,'.open-motion-asset-')));
    assert.deepEqual(readFileSync(staged),png);
    return {upload:{url:'/_blob/abc',contentType:'image/png'}};
  }) as {upload:{url:string}};
  assert.equal(result.upload.url,'/_blob/abc');
  assert.equal(existsSync(staged),false);
  assert.equal(library.list({project,recent:true}).length,1);
  await assert.rejects(useAsset(library,a.id,'https://remote.invalid',root,async()=>({})));
  await assert.rejects(useAsset(library,a.id,project,null,async()=>({})));
  await assert.rejects(useAsset(library,a.id,'open-artifacts://artifact/a2',root,async()=>{throw new Error('not granted');}),/not granted/);
  assert.equal(library.list({project:'open-artifacts://artifact/a2'}).length,0);
  assert.ok(!readdirSync(root).some(x=>x.startsWith('.open-motion-asset-')));
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assetImportWrite,studioAssetMime } from '../src/studio/asset-import.ts';
import { briefWrite } from '../src/studio/brief-edit.ts';
import { emptyBrief } from '@openartifactsai/motion-core/studio-brief';
import { documentSha256 } from '@openartifactsai/live-store';
const id='a'.repeat(32);
const file={name:'产品 Logo.png',size:100};
const receipt={id,url:'/_blob/'+id,sizeBytes:100,contentType:'image/png'};
test('project imports use validated receipt, stable safe filename and create-only guard',()=>{
  const a=assetImportWrite(file,receipt,new Map());
  assert.equal(a.name,'asset-'+id+'.png');
  assert.deepEqual(a.write,{op:'set',path:'assets/'+a.name,data:{ref:'_blob/'+id,mime:'image/png',note:file.name},ifMatch:null});
  const existing=new Map([['assets/old-logo.png',{ref:'_blob/'+id,mime:'image/png'}]]);
  assert.deepEqual(assetImportWrite(file,receipt,existing),{name:'old-logo.png',write:null});
  assert.throws(()=>assetImportWrite(file,{...receipt,contentType:'text/html'},new Map()));
  assert.throws(()=>assetImportWrite(file,{...receipt,url:'https://example.com/a.png'},new Map()));
  assert.throws(()=>studioAssetMime({name:'bad.svg',size:100}));
  assert.throws(()=>studioAssetMime({name:'big.mp4',size:100},99));
  assert.throws(()=>assetImportWrite(file,receipt,new Map([['assets/'+a.name,{ref:'other',mime:'image/png'}]])));
});
test('brief saves use exact original JSON hash, including field order, or create-only null',()=>{
  const draft={...emptyBrief(),goal:'产品宣传片'};
  const base={...emptyBrief(),visualStyle:'black'};
  assert.deepEqual(briefWrite(null,draft),{op:'set',path:'studio/brief',data:draft,ifMatch:null});
  assert.deepEqual(briefWrite(base,draft),{op:'set',path:'studio/brief',data:draft,ifMatch:documentSha256(base)});
  assert.throws(()=>briefWrite({v:1},draft));
  assert.throws(()=>briefWrite(null,{...draft,goal:'x'.repeat(4001)}));
});

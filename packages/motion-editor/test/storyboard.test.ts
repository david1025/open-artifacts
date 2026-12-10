import assert from 'node:assert/strict';
import {test} from 'node:test';
import {playSeconds} from '@openartifactsai/motion-core';
import {boardPage,sceneAssetMentions,sceneTarget,storyboardRows,type BoardPart} from '../src/studio/storyboard.ts';
const part=(key:string|null,label:string,start:number,duration:number):BoardPart=>({key,label,playStart:playSeconds(start),playDur:playSeconds(duration)});
test('storyboard follows actual played order and time, without targeting chapters or duplicate IDs',()=>{
  const parts=[part('end','End',0,3),part('intro','Intro',3,2),part(null,'Chapter',5,1),part('intro','Repeat',6,2)];
  const rows=storyboardRows(parts,null);
  assert.deepEqual(rows.map(r=>r.key),['end','intro',null,'intro']);
  assert.deepEqual(rows.map(r=>r.sample),[1.5,4,5.5,7]);
  assert.deepEqual(rows.map(r=>r.target),['end',null,null,null]);
  assert.equal(sceneTarget(parts,99),null);
  assert.equal(sceneTarget([part('../bad','Bad',0,1)],0),null);
  assert.deepEqual(storyboardRows([part('bad','Bad',0,0),part('bad','Bad',NaN,1)],null),[]);
});
test('source mentions are exact registered quoted names, never dynamic guesses',()=>{
  assert.deepEqual(sceneAssetMentions("kit.assets.url('logo.png'); kit.video(\"demo.mp4\"); 'other-logo.png'; 'logo.png'; kit.assets.url(name)",new Set(['logo.png','demo.mp4'])),['demo.mp4','logo.png']);
  const rows=storyboardRows([part('intro','Intro',0,2)],{modules:[{name:'scene-intro.js',kind:'js',text:"kit.assets.url('logo.png')"}],assets:[{name:'logo.png',ref:'',mime:'image/png'}]});
  assert.deepEqual(rows[0]?.assetMentions,['logo.png']);
  assert.equal(boardPage(rows,'LOGO.PNG',0).total,1);
});
test('board limits thumbnail requests to a page and clamps stale pages',()=>{
  const rows=storyboardRows(Array.from({length:19},(_,i)=>part('s'+i,'Scene '+i,i,1)),null);
  assert.equal(boardPage(rows,'',0).rows.length,8);
  assert.equal(boardPage(rows,'',99).page,2);
  assert.equal(boardPage(rows,'',99).rows.length,3);
  assert.equal(boardPage(rows,'Scene 18',2).page,0);
  assert.equal(boardPage(rows,'Scene 18',2).rows[0]?.index,18);
  assert.deepEqual(boardPage(rows,'no match',2).rows,[]);
});

import {relationTarget,assetSceneMentions} from '../src/studio/storyboard.ts';
test('a relation requires one unambiguous live scene and the exact registered asset',()=>{
  const parts=[part('intro','Intro',0,3),part('end','End',3,2)];
  const asset={name:'logo.png',ref:'_blob/original',mime:'image/png' as const};
  assert.deepEqual(relationTarget(parts,[asset],'intro',asset),{kind:'scene-asset',id:'intro',name:'logo.png'});
  assert.equal(relationTarget(parts,[{...asset,ref:'_blob/replaced'}],'intro',asset),null);
  assert.equal(relationTarget(parts,[{...asset,mime:'image/webp'}],'intro',asset),null);
  assert.equal(relationTarget(parts,[],'intro',asset),null);
  assert.equal(relationTarget(parts,[asset,asset],'intro',asset),null);
  assert.equal(relationTarget(parts,[asset],'missing',asset),null);
  assert.equal(relationTarget([...parts,part('intro','Repeat',5,2)],[asset],'intro',asset),null);
  assert.equal(relationTarget(parts,[asset],'intro',null),null);
});
test('reverse relation lists mentions in played order and never claims unused assets',()=>{
  const parts=[part('end','End',0,2),part('intro','Intro',2,2)];
  const film={modules:[{name:'scene-intro.js',kind:'js' as const,text:"'logo.png'"},{name:'scene-end.js',kind:'js' as const,text:"'logo.png'"}],assets:[{name:'logo.png',ref:'',mime:'image/png' as const}]};
  const rows=storyboardRows(parts,film);
  assert.deepEqual(assetSceneMentions(rows,'logo.png').map(r=>r.key),['end','intro']);
  assert.deepEqual(assetSceneMentions(rows,'unknown.png'),[]);
});

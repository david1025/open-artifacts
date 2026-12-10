import assert from 'node:assert/strict';
import { test } from 'node:test';
import { studioRequest } from '../src/studio-request.ts';
import { REQUEST_LIMITS } from '../src/requests/common.ts';
test('scene request preserves user text and targets stable scene id, not label or positional index',()=>{
  const request=studioRequest({kind:'scene',id:'intro'},'修改标题，其他场景不变');
  assert.match(request.text,/^修改标题，其他场景不变/);
  assert.match(request.text,/scene ID intro/);
  assert.match(request.text,/If it no longer exists, stop/);
  assert.deepEqual(request.context,{studioScope:'scene',sceneId:'intro'});
  assert.throws(()=>studioRequest({kind:'scene',id:'../intro'},'change'));
  assert.throws(()=>studioRequest({kind:'scene',id:'intro'},' '));
});
test('asset, library and brief requests preserve the existing project and bound payload',()=>{
  assert.match(studioRequest({kind:'asset',name:'logo.png'},'使用Logo').text,/existing film asset logo.png/);
  assert.throws(()=>studioRequest({kind:'asset',name:'../logo.png'},'use'));
  assert.match(studioRequest({kind:'library'},'找Logo').text,/MotionAssets use/);
  assert.match(studioRequest({kind:'brief'},'更新风格').text,/Do not change the actual scenes/);
  assert.throws(()=>studioRequest({kind:'brief'},'a'.repeat(701)));
  const long=studioRequest({kind:'scene',id:'intro'},'中'.repeat(700));
  assert.ok(new TextEncoder().encode(JSON.stringify(long)).length<=REQUEST_LIMITS.payloadBytes);
});

test('production planning is read-only and execution requires a confirmed plan and bounded native delegation',()=>{
  const plan=studioRequest({kind:'production',mode:'plan'},'制作60秒产品视频');
  assert.deepEqual(plan.context,{studioScope:'production',productionMode:'plan'});
  assert.match(plan.text,/Do not import assets, edit film documents/);
  assert.match(plan.text,/asset-plan-read/);
  assert.match(plan.text,/asset-plan-save/);
  assert.match(plan.text,/proposal/);
  assert.match(plan.text,/only the project owner can approve/);
  assert.match(plan.text,/user review/);
  const produce=studioRequest({kind:'production',mode:'produce'},'执行已确认方案');
  assert.deepEqual(produce.context,{studioScope:'production',productionMode:'produce'});
  assert.match(produce.text,/otherwise ask first/);
  assert.match(produce.text,/approved plan/);
  assert.match(produce.text,/scene module SHA-256/);
  assert.match(produce.text,/A proposed or stale asset plan is never approval/);
  assert.match(produce.text,/at most three/);
  assert.match(produce.text,/children return proposals only/);
  assert.match(produce.text,/work sequentially/);
  assert.match(produce.text,/parent alone/);
  const long=studioRequest({kind:'production',mode:'produce'},'中'.repeat(700));
  assert.ok(long.text.length<=REQUEST_LIMITS.text);
  assert.ok(new TextEncoder().encode(JSON.stringify(long)).length<=REQUEST_LIMITS.payloadBytes);
  assert.throws(()=>studioRequest({kind:'production',mode:'invalid'} as unknown as Parameters<typeof studioRequest>[0],'x'),/Invalid production mode/);
});

import { STUDIO_PRESETS, reviewMoments } from '../src/studio-quality.ts';
test('creative presets are bounded and affect planning only',()=>{
  for(const preset of STUDIO_PRESETS){
    const request=studioRequest({kind:'production',mode:'plan',preset},'中'.repeat(700));
    assert.equal(request.context?.preset,preset);
    assert.match(request.text,/studio-quality.md/);
    assert.ok(request.text.length<=REQUEST_LIMITS.text);
    assert.ok(new TextEncoder().encode(JSON.stringify(request)).length<=REQUEST_LIMITS.payloadBytes);
  }
  assert.throws(()=>studioRequest({kind:'production',mode:'plan',preset:'bad' as never},'test'),/Invalid creative preset/);
  const produce=studioRequest({kind:'production',mode:'produce',preset:'tech'},'中'.repeat(700));
  assert.equal(produce.context?.preset,undefined);
  const review=studioRequest({kind:'production',mode:'review'},'中'.repeat(700));
  assert.equal(review.title,'Review video quality');
  assert.match(review.text,/Do not edit, save, export/);
  assert.match(review.text,/mark unchecked items/);
});
test('review moments use played, not source, timing and stay inside the scene',()=>{
  const rows=reviewMoments([{playStart:0,playDur:4},{playStart:4,playDur:0.05},{playStart:4.05,playDur:2},{playStart:6.05,playDur:0},{playStart:NaN,playDur:4}]);
  assert.deepEqual(rows.map(r=>r.index),[0,1,2]);
  assert.deepEqual(rows[0]?.moments.map(m=>m.time),[0.4,2,3.6]);
  assert.equal(rows[1]?.short,true);
  assert.equal(rows[1]?.moments.length,1);
  for(const m of rows[2]!.moments)assert.ok(m.time>4.05&&m.time<6.05);
  assert.deepEqual(reviewMoments([]),[]);
});

test('scene plus asset request has two stable identities and a bounded scope',()=>{
  const request=studioRequest({kind:'scene-asset',id:'intro',name:'logo.png'},'把这个Logo加入开场');
  assert.deepEqual(request.context,{studioScope:'scene-asset',sceneId:'intro',assetName:'logo.png'});
  assert.match(request.text,/existing scene ID intro using registered film asset logo.png/);
  assert.match(request.text,/never substitute/);
  assert.match(request.text,/ask before expanding scope/);
  assert.match(request.text,/Do not import or overwrite assets/);
  assert.throws(()=>studioRequest({kind:'scene-asset',id:'../intro',name:'logo.png'},'x'));
  assert.throws(()=>studioRequest({kind:'scene-asset',id:'intro',name:'../logo.png'},'x'));
  const long=studioRequest({kind:'scene-asset',id:'a'.repeat(32),name:'a'.repeat(64)},'中'.repeat(700));
  assert.ok(long.text.length<=REQUEST_LIMITS.text);
  assert.ok(new TextEncoder().encode(JSON.stringify(long)).length<=REQUEST_LIMITS.payloadBytes);
});

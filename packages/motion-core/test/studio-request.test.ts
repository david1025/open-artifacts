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
  assert.match(plan.text,/Do not edit or save/);
  assert.match(plan.text,/user review/);
  const produce=studioRequest({kind:'production',mode:'produce'},'执行已确认方案');
  assert.deepEqual(produce.context,{studioScope:'production',productionMode:'produce'});
  assert.match(produce.text,/ask for confirmation first/);
  assert.match(produce.text,/at most three/);
  assert.match(produce.text,/children return proposals only/);
  assert.match(produce.text,/work sequentially/);
  assert.match(produce.text,/parent alone/);
  const long=studioRequest({kind:'production',mode:'produce'},'中'.repeat(700));
  assert.ok(long.text.length<=REQUEST_LIMITS.text);
  assert.ok(new TextEncoder().encode(JSON.stringify(long)).length<=REQUEST_LIMITS.payloadBytes);
  assert.throws(()=>studioRequest({kind:'production',mode:'invalid'} as unknown as Parameters<typeof studioRequest>[0],'x'),/Invalid production mode/);
});

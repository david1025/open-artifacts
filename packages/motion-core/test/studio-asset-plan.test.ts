import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assetPlanDraftProblem,assetPlanProblem,createAssetPlan,setAssetPlanStatus,assetPlanMatchesSnapshot,assetPlanImpact,type StudioAssetPlanDraft } from '../src/studio-asset-plan.ts';

const draft:StudioAssetPlanDraft={
  v:1,title:'产品功能演示素材方案',summary:'使用真实后台截图讲解核心查询流程。',
  sceneSnapshot:[
    {id:'intro',name:'开场',dur:4,sourceHash:'a'.repeat(64)},
    {id:'demo',name:'功能演示',dur:8,sourceHash:'b'.repeat(64)},
  ],
  assetSnapshot:[
    {name:'dashboard.png',mime:'image/png',sourceHash:'1'.repeat(64)},
    {name:'brand.woff2',mime:'font/woff2',sourceHash:'2'.repeat(64)},
    {name:'unused.mp4',mime:'video/mp4',sourceHash:'3'.repeat(64)},
  ],
  assignments:[
    {sceneId:'demo',assetName:'dashboard.png',role:'hero',purpose:'展示真实查询结果',treatment:'保留截图原样，先全屏再平滑放大结果表格。',timing:'第2至第7秒',reason:'这是产品真实功能的直接证据。',preserve:['不得改动表格数值和字段名'],confidence:'high'},
    {sceneId:null,assetName:'brand.woff2',role:'font',purpose:'全片品牌字体',treatment:'作为全局标题字体使用。',timing:'全片',reason:'保持品牌视觉一致。',preserve:['不伪造字体字重'],confidence:'medium'},
  ],
  unusedAssets:[{assetName:'unused.mp4',reason:'内容与当前产品功能主题无关，暂不使用。'}],
  openQuestions:['是否需要在结尾出现产品官网地址？'],
};
const liveScenes=draft.sceneSnapshot.map(s=>({...s}));
const liveAssets=draft.assetSnapshot.map(a=>({...a}));
test('asset plan validates a complete scene and asset mapping and has a review lifecycle',()=>{
  assert.equal(assetPlanDraftProblem(draft),null);
  const plan=createAssetPlan(draft,'2026-12-10T08:00:00.000Z');
  assert.equal(plan.status,'proposed');
  assert.equal(plan.approvedAt,null);
  assert.equal(assetPlanProblem(plan),null);
  const approved=setAssetPlanStatus(plan,'approved','2026-12-10T08:05:00.000Z');
  assert.equal(approved.status,'approved');
  assert.equal(approved.approvedAt,'2026-12-10T08:05:00.000Z');
  assert.equal(assetPlanProblem(approved),null);
  const revoked=setAssetPlanStatus(approved,'proposed');
  assert.equal(revoked.approvedAt,null);
  assert.equal(assetPlanProblem(revoked),null);
});
test('asset plan rejects stale identities, duplicates, missing asset accounting and unsafe refs',()=>{
  assert.match(assetPlanDraftProblem({...draft,sceneSnapshot:[...draft.sceneSnapshot,{...draft.sceneSnapshot[0]!}]} )||'duplicate',/duplicate/i);
  assert.match(assetPlanDraftProblem({...draft,assignments:[...draft.assignments,{...draft.assignments[0]!}]})||'duplicate',/duplicate/i);
  assert.match(assetPlanDraftProblem({...draft,assignments:draft.assignments.slice(0,1)})||'unaccounted',/Every project asset/);
  assert.match(assetPlanDraftProblem({...draft,assetSnapshot:[{...draft.assetSnapshot[0]!,sourceHash:'bad'},...draft.assetSnapshot.slice(1)]})||'asset hash',/asset-document SHA-256/);
  assert.match(assetPlanDraftProblem({...draft,assignments:[{...draft.assignments[0]!,sceneId:'missing'},draft.assignments[1]! ]})||'scene',/scene/);
  assert.match(assetPlanDraftProblem({...draft,sceneSnapshot:[{...draft.sceneSnapshot[0]!,sourceHash:'bad'},draft.sceneSnapshot[1]! ]})||'hash',/SHA-256/);
  assert.match(assetPlanDraftProblem({...draft,assignments:[{...draft.assignments[0]!,role:'footage'},draft.assignments[1]! ]})||'role',/Footage roles require a video asset/);
  assert.match(assetPlanProblem({...createAssetPlan(draft,'2026-12-10T08:00:00.000Z'),status:'approved',approvedAt:null})||'approval',/approval time/);
});
test('approval is current only while scene order, source hashes, duration and asset identities match',()=>{
  const plan=createAssetPlan(draft,'2026-12-10T08:00:00.000Z');
  assert.equal(assetPlanMatchesSnapshot(plan,liveScenes,liveAssets),true);
  assert.equal(assetPlanMatchesSnapshot(plan,[{...liveScenes[0]!,sourceHash:'c'.repeat(64)},liveScenes[1]!],liveAssets),false);
  assert.equal(assetPlanMatchesSnapshot(plan,[liveScenes[1]!,liveScenes[0]!],liveAssets),false);
  assert.equal(assetPlanMatchesSnapshot(plan,[{...liveScenes[0]!,dur:5},liveScenes[1]!],liveAssets),false);
  assert.equal(assetPlanMatchesSnapshot(plan,liveScenes,[{...liveAssets[0]!,sourceHash:'4'.repeat(64)},...liveAssets.slice(1)]),false);
  assert.equal(assetPlanMatchesSnapshot(plan,liveScenes,liveAssets.slice(0,2)),false);
});

test('impact identifies repeated assignments without claiming actual runtime dependencies',()=>{
  const plan=createAssetPlan({...draft,assignments:[...draft.assignments,{...draft.assignments[0]!,sceneId:'intro'}]});
  const assets=[{...liveAssets[0]!,sourceHash:'4'.repeat(64)},...liveAssets.slice(1)];
  const result=assetPlanImpact(plan,liveScenes,assets);
  assert.deepEqual(result.changedAssets,['dashboard.png']);
  assert.deepEqual(result.affectedSceneIds,['intro','demo']);
  assert.equal(result.globalImpact,false);
  assert.equal(assetPlanMatchesSnapshot(plan,liveScenes,assets),false);
});
test('unused replacement does not imply a scene impact; global changes and reordering do',()=>{
  const plan=createAssetPlan(draft);
  const unused=assetPlanImpact(plan,liveScenes,[...liveAssets.slice(0,2),{...liveAssets[2]!,sourceHash:'4'.repeat(64)}]);
  assert.deepEqual(unused.affectedSceneIds,[]);
  assert.deepEqual(unused.changedAssets,['unused.mp4']);
  const font=assetPlanImpact(plan,liveScenes,[liveAssets[0]!,{...liveAssets[1]!,sourceHash:'4'.repeat(64)},liveAssets[2]!]);
  assert.equal(font.globalImpact,true);
  assert.deepEqual(font.affectedSceneIds,['intro','demo']);
  assert.equal(assetPlanImpact(plan,[liveScenes[1]!,liveScenes[0]!],liveAssets).orderChanged,true);
  const removed=assetPlanImpact(plan,liveScenes.slice(0,1),liveAssets.slice(1));
  assert.deepEqual(removed.removedScenes,['demo']);
  assert.deepEqual(removed.removedAssets,['dashboard.png']);
});

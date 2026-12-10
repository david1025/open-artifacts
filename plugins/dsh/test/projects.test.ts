import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { test } from 'node:test';
import { emptyBrief, briefProblem, STUDIO_BRIEF_PATH } from '@openartifactsai/motion-core/studio-brief';
import { STUDIO_ASSET_PLAN_PATH, assetPlanProblem, type StudioAssetPlanDraft } from '@openartifactsai/motion-core/studio-asset-plan';
import { projectAction } from '../src/server/projects.ts';
import { DbHost } from '../../../packages/type-server/src/db-host.ts';
import { TYPES } from '../../../packages/type-server/src/types.ts';

const url='open-artifacts://artifact/a1';
type Reply={revision:string;brief:ReturnType<typeof emptyBrief>;saved?:boolean};
test('project context survives reopening the real Motion document store, supports partial edits, and rejects stale writes', async t=>{
  const root=mkdtempSync(join(tmpdir(),'open-motion-brief-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const open=()=>new DbHost({root,viewerName:'Ada',emit:()=>undefined,writesProblem:TYPES.motion.writesProblem!});
  let db=open();
  const call=async(tool:string,args:Record<string,unknown>):Promise<unknown>=>{
    assert.equal(args.url,url);
    if(tool==='Artifact') return {type:'motion'};
    assert.equal(tool,'ArtifactData');
    assert.ok(args.path===STUDIO_BRIEF_PATH||args.path===STUDIO_ASSET_PLAN_PATH);
    if(args.action==='get') return db.runReserved('open-artifacts.db.read',{path:args.path});
    assert.equal(args.action,'set');
    return db.runReserved('open-artifacts.db.write',{writes:[{op:'set',path:args.path,data:args.data,if_match:args.if_match}],require_if_match:true});
  };
  const read=()=>projectAction({action:'read',project:url},call) as Promise<Reply>;
  const save=(revision:string,fields:Record<string,unknown>)=>projectAction({action:'save',project:url,revision,...fields},call) as Promise<Reply>;
  assert.equal((await read()).revision,'new');
  const saved=await save('new',{goal:'30秒产品宣传片',visualStyle:'黑金风格',constraints:'保留原始产品截图'});
  assert.equal(saved.saved,true);
  assert.match(saved.revision,/^[a-f0-9]{64}$/);
  db=open();
  assert.deepEqual((await read()).brief,saved.brief);
  const edited=await save(saved.revision,{nextSteps:'完善开场'});
  assert.equal(edited.brief.goal,'30秒产品宣传片');
  assert.equal(edited.brief.nextSteps,'完善开场');
  await assert.rejects(save(saved.revision,{goal:'stale'}),/changed/i);
  assert.equal((await read()).revision,edited.revision);
  await assert.rejects(save(edited.revision,{goal:'x'.repeat(4001)}),/4000/);
  assert.equal((await read()).brief.goal,'30秒产品宣传片');
  assert.equal(briefProblem({...edited.brief,secret:'unexpected'}),'Unexpected project brief field.');
  assert.ok(TYPES.motion.writesProblem!([{op:'set',path:STUDIO_BRIEF_PATH,data:{v:1}}],()=>undefined));
  const findings=TYPES.motion.check(new Map([[STUDIO_BRIEF_PATH,JSON.stringify(edited.brief)]]));
  assert.ok(!findings.some(f=>f.file==='db/studio/brief.json'));
});
test('refuses remote, non-Motion and unverified writes',async()=>{
  await assert.rejects(projectAction({action:'read',project:'https://remote.invalid'},async()=>{throw new Error('unexpected call');}),/local Motion/);
  await assert.rejects(projectAction({action:'read',project:url},async()=>({type:'docs'})),/accessible local Motion/);
  await assert.rejects(projectAction({action:'read',project:url},async()=>({type:'motion',cloud:{}})),/accessible local Motion/);
  await assert.rejects(projectAction({action:'save',project:url,revision:'*',goal:'bad'},async(tool)=>tool==='Artifact'?{type:'motion'}:{exists:false}),/changed/);
});

const assetPlan:StudioAssetPlanDraft={
  v:1,title:'功能演示素材编排',summary:'将真实产品截图放入功能演示场景。',
  sceneSnapshot:[{id:'demo',name:'功能演示',dur:8,sourceHash:'a'.repeat(64)}],
  assetSnapshot:[{name:'dashboard.png',mime:'image/png',sourceHash:'1'.repeat(64)}],
  assignments:[{sceneId:'demo',assetName:'dashboard.png',role:'hero',purpose:'展示真实产品界面',treatment:'保持原图并平滑放大结果区域。',timing:'第2至第7秒',reason:'真实界面是本段核心证据。',preserve:['不改动字段、数值和布局'],confidence:'high'}],
  unusedAssets:[],openQuestions:[],
};
test('asset plan is saved as a proposal, survives reopening and rejects stale revisions',async t=>{
  const root=mkdtempSync(join(tmpdir(),'open-motion-asset-plan-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const open=()=>new DbHost({root,viewerName:'Ada',emit:()=>undefined,writesProblem:TYPES.motion.writesProblem!});
  let db=open();
  const call=async(tool:string,args:Record<string,unknown>):Promise<unknown>=>{
    assert.equal(args.url,url);
    if(tool==='Artifact')return {type:'motion'};
    assert.equal(tool,'ArtifactData');
    assert.equal(args.path,STUDIO_ASSET_PLAN_PATH);
    if(args.action==='get')return db.runReserved('open-artifacts.db.read',{path:args.path});
    assert.equal(args.action,'set');
    return db.runReserved('open-artifacts.db.write',{writes:[{op:'set',path:args.path,data:args.data,if_match:args.if_match}],require_if_match:true});
  };
  const read=()=>projectAction({action:'asset-plan-read',project:url},call) as Promise<{revision:string;plan:unknown}>;
  const save=(revision:string,plan:unknown)=>projectAction({action:'asset-plan-save',project:url,revision,planJson:JSON.stringify(plan)},call) as Promise<{revision:string;plan:unknown;saved:boolean}>;
  assert.deepEqual(await read(),{project:url,revision:'new',plan:null,note:'A proposal is not approved. Studio checks the exact scene IDs, scene module hashes and asset-document hashes before the owner can approve it.'});
  const saved=await save('new',assetPlan);
  assert.equal(saved.saved,true);
  assert.match(saved.revision,/^[a-f0-9]{64}$/);
  assert.equal((saved.plan as {status:string}).status,'proposed');
  assert.equal((saved.plan as {approvedAt:unknown}).approvedAt,null);
  assert.equal(assetPlanProblem(saved.plan),null);
  db=open();
  const reopened=await read();
  assert.deepEqual(reopened.plan,saved.plan);
  assert.equal(reopened.revision,saved.revision);
  await assert.rejects(save('new',assetPlan),/changed/i);
  await assert.rejects(save(saved.revision,{...assetPlan,secret:'not allowed'}),/unexpected fields/i);
  await assert.rejects(save(saved.revision,{...assetPlan,status:'approved'}),/unexpected fields/i);
  assert.equal((await read()).revision,saved.revision);
  assert.ok(!TYPES.motion.writesProblem!([{op:'set',path:STUDIO_ASSET_PLAN_PATH,data:saved.plan}],()=>undefined));
  assert.ok(TYPES.motion.writesProblem!([{op:'set',path:STUDIO_ASSET_PLAN_PATH,data:{v:1}}],()=>undefined));
});

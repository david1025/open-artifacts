import assert from 'node:assert/strict';
import { test } from 'node:test';
import { documentSha256 } from '@openartifactsai/live-store';
import { createAssetPlan,type StudioAssetPlanDraft } from '@openartifactsai/motion-core/studio-asset-plan';
import { assetPlanWrite } from '../src/studio/asset-plan-edit.ts';
import type { JsonRecord } from '@openartifactsai/runtime';

const draft:StudioAssetPlanDraft={
  v:1,title:'Asset plan',summary:'Map a real screenshot to the demo scene.',
  sceneSnapshot:[{id:'demo',name:'Demo',dur:6,sourceHash:'a'.repeat(64)}],
  assetSnapshot:[{name:'screen.png',mime:'image/png',sourceHash:'1'.repeat(64)}],
  assignments:[{sceneId:'demo',assetName:'screen.png',role:'hero',purpose:'Show the real product screen',treatment:'Keep the screenshot unchanged and zoom into the result table.',timing:'Seconds 2–5',reason:'It is the actual product UI.',preserve:['Keep all values and labels intact'],confidence:'high'}],
  unusedAssets:[],openQuestions:[],
};
test('asset plan writes are project-scoped, revision-guarded and explicitly approved',()=>{
  const plan=createAssetPlan(draft,'2026-12-10T08:00:00.000Z');
  const first=assetPlanWrite(null,plan);
  assert.equal(first.path,'studio/asset-plan');
  if(first.op!=='set')throw new Error('expected a set write');
  assert.equal(first.ifMatch,null);
  assert.equal((first.data as {status:string}).status,'proposed');
  const before={...plan} as unknown as JsonRecord;
  const approved=assetPlanWrite(before,plan,'approved');
  if(approved.op!=='set')throw new Error('expected a set write');
  assert.equal(approved.ifMatch,documentSha256(before));
  assert.equal((approved.data as {status:string}).status,'approved');
  assert.match((approved.data as {approvedAt:string}).approvedAt,/^2026-/);
  assert.throws(()=>assetPlanWrite({v:1,status:'broken'},plan),/invalid/i);
});

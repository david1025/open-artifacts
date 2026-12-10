import { documentSha256 } from '@openartifactsai/live-store';
import { STUDIO_ASSET_PLAN_PATH, assetPlanProblem, setAssetPlanStatus, type AssetPlanStatus, type StudioAssetPlan } from '@openartifactsai/motion-core/studio-asset-plan';
import type { DbWrite, JsonRecord } from '@openartifactsai/runtime';
export function assetPlanWrite(before:JsonRecord|null,plan:StudioAssetPlan,status:AssetPlanStatus=plan.status):DbWrite{
  const next=setAssetPlanStatus(plan,status);
  const problem=assetPlanProblem(next);
  if(problem)throw new Error(problem);
  if(before!==null&&assetPlanProblem(before))throw new Error('Existing asset plan is invalid; cannot overwrite it.');
  return {op:'set',path:STUDIO_ASSET_PLAN_PATH,data:{...next} as unknown as JsonRecord,ifMatch:before===null?null:documentSha256(before)};
}

import { isAssetMime, isFilmName, isSceneId } from './names.ts';
import { utf8Bytes } from './json.ts';

/** Project-scoped, reviewable asset-to-scene mapping. Never part of the player's render data. */
export const STUDIO_ASSET_PLAN_PATH = 'studio/asset-plan';
export const ASSET_PLAN_ROLES = ['hero','supporting','overlay','background','footage','voice','font','film-wide'] as const;
export type AssetPlanRole = typeof ASSET_PLAN_ROLES[number];
export type AssetPlanConfidence = 'high'|'medium'|'low';
export type AssetPlanStatus = 'proposed'|'approved';
export interface AssetPlanSceneSnapshot { id:string; name:string; dur:number; sourceHash:string }
export interface AssetPlanAssetSnapshot { name:string; mime:string; sourceHash:string }
export interface AssetPlanAssignment {
  sceneId:string|null;
  assetName:string;
  role:AssetPlanRole;
  purpose:string;
  treatment:string;
  timing:string;
  reason:string;
  preserve:string[];
  confidence:AssetPlanConfidence;
}
export interface AssetPlanUnused { assetName:string; reason:string }
export interface StudioAssetPlanDraft {
  v:1;
  title:string;
  summary:string;
  sceneSnapshot:AssetPlanSceneSnapshot[];
  assetSnapshot:AssetPlanAssetSnapshot[];
  assignments:AssetPlanAssignment[];
  unusedAssets:AssetPlanUnused[];
  openQuestions:string[];
}
export interface StudioAssetPlan extends StudioAssetPlanDraft {
  status:AssetPlanStatus;
  createdAt:string;
  approvedAt:string|null;
}
export interface LiveAssetPlanScene { id:string; name:string; dur:number; sourceHash:string }
export interface LiveAssetPlanAsset { name:string; mime:string; sourceHash:string }

const HEX_SHA=/^[a-f0-9]{64}$/;
const MAX_SCENES=24,MAX_ASSETS=96,MAX_ASSIGNMENTS=96;
const text=(value:unknown,max:number,min=1)=>typeof value==='string'&&value.trim().length>=min&&value.length<=max;
const iso=(value:unknown)=>typeof value==='string'&&Number.isFinite(Date.parse(value))&&new Date(Date.parse(value)).toISOString()===value;
function object(value:unknown):value is Record<string,unknown>{return !!value&&typeof value==='object'&&!Array.isArray(value);}
function exactKeys(value:Record<string,unknown>,allowed:readonly string[]):boolean{return Object.keys(value).every(k=>allowed.includes(k));}

export function assetPlanDraftProblem(value:unknown):string|null{
  if(!object(value))return 'Asset plan must be an object.';
  const keys=['v','title','summary','sceneSnapshot','assetSnapshot','assignments','unusedAssets','openQuestions'];
  if(!exactKeys(value,keys))return 'Asset plan contains unexpected fields.';
  if(value.v!==1)return 'Asset plan requires v: 1.';
  if(!text(value.title,120))return 'Asset plan title must contain 1–120 characters.';
  if(!text(value.summary,1200))return 'Asset plan summary must contain 1–1200 characters.';
  if(!Array.isArray(value.sceneSnapshot)||value.sceneSnapshot.length<1||value.sceneSnapshot.length>MAX_SCENES)return 'Scene snapshot must contain 1–24 scenes.';
  const sceneIds=new Set<string>();
  for(const item of value.sceneSnapshot){
    if(!object(item)||!exactKeys(item,['id','name','dur','sourceHash'])||!isSceneId(item.id)||!text(item.name,48)||typeof item.dur!=='number'||!Number.isFinite(item.dur)||item.dur<=0||item.dur>36000||typeof item.sourceHash!=='string'||!HEX_SHA.test(item.sourceHash))return 'Each scene snapshot needs an exact ID, name, duration and module SHA-256.';
    if(sceneIds.has(item.id))return 'Scene snapshot contains duplicate IDs.';
    sceneIds.add(item.id);
  }
  if(!Array.isArray(value.assetSnapshot)||value.assetSnapshot.length<1||value.assetSnapshot.length>MAX_ASSETS)return 'Asset snapshot must contain 1–96 assets.';
  const assetByName=new Map<string,AssetPlanAssetSnapshot>();
  for(const item of value.assetSnapshot){
    if(!object(item)||!exactKeys(item,['name','mime','sourceHash'])||!isFilmName(item.name)||!isAssetMime(item.mime)||typeof item.sourceHash!=='string'||!HEX_SHA.test(item.sourceHash))return 'Each asset snapshot needs a valid project asset name, MIME type and asset-document SHA-256.';
    if(assetByName.has(item.name))return 'Asset snapshot contains duplicate names.';
    assetByName.set(item.name,item as unknown as AssetPlanAssetSnapshot);
  }
  if(!Array.isArray(value.assignments)||value.assignments.length<1||value.assignments.length>MAX_ASSIGNMENTS)return 'Asset plan must contain 1–96 assignments.';
  const assignmentKeys=new Set<string>(),usedAssets=new Set<string>();
  for(const item of value.assignments){
    if(!object(item)||!exactKeys(item,['sceneId','assetName','role','purpose','treatment','timing','reason','preserve','confidence']))return 'An asset assignment contains unexpected fields.';
    if(item.sceneId!==null&&!isSceneId(item.sceneId))return 'Assignment scene ID is invalid.';
    if(item.sceneId!==null&&!sceneIds.has(item.sceneId))return 'Assignment references a scene outside the snapshot.';
    if(typeof item.assetName!=='string'||!assetByName.has(item.assetName))return 'Assignment references an asset outside the snapshot.';
    if(!(ASSET_PLAN_ROLES as readonly unknown[]).includes(item.role))return 'Assignment role is invalid.';
    const media=assetByName.get(item.assetName)!.mime;
    if(item.role==='footage'&&!media.startsWith('video/'))return 'Footage roles require a video asset.';
    if(item.role==='voice'&&!media.startsWith('audio/'))return 'Voice roles require an audio asset.';
    if(item.role==='font'&&!media.startsWith('font/'))return 'Font roles require a font asset.';
    if(['hero','supporting','overlay','background'].includes(String(item.role))&&!media.startsWith('image/'))return 'Visual scene roles require an image asset.';
    if(!text(item.purpose,120)||!text(item.treatment,300)||!text(item.timing,80)||!text(item.reason,200))return 'Assignment purpose, treatment, timing and reason must be present and within their limits.';
    if(!Array.isArray(item.preserve)||item.preserve.length>6||item.preserve.some(x=>!text(x,100)))return 'Assignment preservation notes must be up to 6 short text items.';
    if(!['high','medium','low'].includes(String(item.confidence)))return 'Assignment confidence must be high, medium or low.';
    if(item.sceneId===null&&!['font','voice','film-wide'].includes(String(item.role)))return 'Only film-wide, font or voice assets can have a global assignment.';
    const key=(item.sceneId??'@film')+'\0'+item.assetName;
    if(assignmentKeys.has(key))return 'Asset plan contains a duplicate scene/asset assignment.';
    assignmentKeys.add(key);usedAssets.add(item.assetName);
  }
  if(!Array.isArray(value.unusedAssets)||value.unusedAssets.length>MAX_ASSETS)return 'Unused assets must be a list of at most 96 items.';
  const unused=new Set<string>();
  for(const item of value.unusedAssets){
    if(!object(item)||!exactKeys(item,['assetName','reason'])||typeof item.assetName!=='string'||!assetByName.has(item.assetName)||!text(item.reason,180))return 'Each unused asset needs an exact asset name and reason.';
    if(unused.has(item.assetName)||usedAssets.has(item.assetName))return 'Unused assets must be unique and cannot also be assigned.';
    unused.add(item.assetName);
  }
  if([...assetByName.keys()].some(name=>!usedAssets.has(name)&&!unused.has(name)))return 'Every project asset must be assigned or have an explicit unused reason.';
  if(!Array.isArray(value.openQuestions)||value.openQuestions.length>8||value.openQuestions.some(x=>!text(x,240)))return 'Open questions must be up to 8 short text items.';
  if(utf8Bytes(JSON.stringify(value))>160*1024)return 'Asset plan exceeds the 160 KiB planning-document budget; shorten descriptions or reduce assignments.';
  return null;
}

export function assetPlanProblem(value:unknown):string|null{
  if(!object(value))return 'Saved asset plan must be an object.';
  if(!exactKeys(value,['v','title','summary','sceneSnapshot','assetSnapshot','assignments','unusedAssets','openQuestions','status','createdAt','approvedAt']))return 'Saved asset plan contains unexpected fields.';
  const draft:Record<string,unknown>={};
  for(const key of ['v','title','summary','sceneSnapshot','assetSnapshot','assignments','unusedAssets','openQuestions'])draft[key]=value[key];
  const problem=assetPlanDraftProblem(draft);
  if(problem)return problem;
  if(value.status!=='proposed'&&value.status!=='approved')return 'Asset plan status must be proposed or approved.';
  if(!iso(value.createdAt))return 'Asset plan creation time is invalid.';
  if(value.status==='approved'?!iso(value.approvedAt):value.approvedAt!==null)return 'Asset plan approval time does not match its status.';
  return null;
}

export function createAssetPlan(draft:unknown,now=new Date().toISOString()):StudioAssetPlan{
  const problem=assetPlanDraftProblem(draft);
  if(problem)throw new Error(problem);
  if(!iso(now))throw new Error('Asset plan timestamp must be an ISO date.');
  return {...(draft as StudioAssetPlanDraft),status:'proposed',createdAt:now,approvedAt:null};
}
export function setAssetPlanStatus(plan:StudioAssetPlan,status:AssetPlanStatus,now=new Date().toISOString()):StudioAssetPlan{
  const next:StudioAssetPlan={...plan,status,approvedAt:status==='approved'?now:null};
  const problem=assetPlanProblem(next);
  if(problem)throw new Error(problem);
  return next;
}

/** Exact snapshot match: a changed scene source, order, duration or asset document makes approval stale. */
export function assetPlanMatchesSnapshot(plan:StudioAssetPlan,scenes:readonly LiveAssetPlanScene[],assets:readonly LiveAssetPlanAsset[]):boolean{
  if(scenes.length!==plan.sceneSnapshot.length||assets.length!==plan.assetSnapshot.length)return false;
  for(let i=0;i<scenes.length;i++){
    const live=scenes[i],saved=plan.sceneSnapshot[i];
    if(!live||!saved||live.id!==saved.id||live.name!==saved.name||live.dur!==saved.dur||live.sourceHash!==saved.sourceHash)return false;
  }
  const liveAssets=[...assets].sort((a,b)=>a.name.localeCompare(b.name));
  const savedAssets=[...plan.assetSnapshot].sort((a,b)=>a.name.localeCompare(b.name));
  return liveAssets.every((a,i)=>{const b=savedAssets[i];return !!b&&a.name===b.name&&a.mime===b.mime&&a.sourceHash===b.sourceHash;});
}

/** Explain stale approval without treating planned assignments as proof of runtime use.
 * Global assets and changed scene order may affect the entire film. Never authorize
 * partial execution from this report; the exact-snapshot approval gate remains. */
export function assetPlanImpact(plan:StudioAssetPlan,scenes:readonly LiveAssetPlanScene[],assets:readonly LiveAssetPlanAsset[]){
  const oldScenes=new Map(plan.sceneSnapshot.map(s=>[s.id,s]));
  const newScenes=new Map(scenes.map(s=>[s.id,s]));
  const oldAssets=new Map(plan.assetSnapshot.map(a=>[a.name,a]));
  const newAssets=new Map(assets.map(a=>[a.name,a]));
  const changedScenes=[...oldScenes.keys()].filter(id=>{
    const a=oldScenes.get(id)!,b=newScenes.get(id);
    return !b||a.name!==b.name||a.dur!==b.dur||a.sourceHash!==b.sourceHash;
  });
  const addedScenes=scenes.filter(s=>!oldScenes.has(s.id)).map(s=>s.id);
  const removedScenes=plan.sceneSnapshot.filter(s=>!newScenes.has(s.id)).map(s=>s.id);
  const changedAssets=plan.assetSnapshot.filter(a=>{
    const b=newAssets.get(a.name);return !b||a.mime!==b.mime||a.sourceHash!==b.sourceHash;
  }).map(a=>a.name);
  const addedAssets=assets.filter(a=>!oldAssets.has(a.name)).map(a=>a.name);
  const removedAssets=plan.assetSnapshot.filter(a=>!newAssets.has(a.name)).map(a=>a.name);
  const orderChanged=plan.sceneSnapshot.map(s=>s.id).join(',')!==scenes.map(s=>s.id).join(',');
  const changed=new Set(changedAssets);
  const affected=new Set([...changedScenes,...addedScenes]);
  const globalImpact=orderChanged||plan.assignments.some(a=>changed.has(a.assetName)&&a.sceneId===null);
  for(const a of plan.assignments)if(changed.has(a.assetName)&&a.sceneId!==null)affected.add(a.sceneId);
  if(globalImpact)for(const s of scenes)affected.add(s.id);
  return {changedScenes,addedScenes,removedScenes,changedAssets,addedAssets,removedAssets,orderChanged,globalImpact,
    affectedSceneIds:scenes.filter(s=>affected.has(s.id)).map(s=>s.id),
    unaffectedByPlanSceneIds:scenes.filter(s=>!affected.has(s.id)).map(s=>s.id)};
}

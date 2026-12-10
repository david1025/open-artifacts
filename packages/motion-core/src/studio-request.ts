import { isStudioPreset, PRESET_GUIDANCE, type StudioPreset } from './studio-quality.ts';
import { isSceneId, isFilmName } from './names.ts';
import { REQUEST_LIMITS, type VideoAgentRequest } from './requests/common.ts';
export type StudioScope = {kind:'scene';id:string}|{kind:'asset';name:string}|{kind:'scene-asset';id:string;name:string}|{kind:'library'}|{kind:'brief'}|{kind:'production';mode:'plan'|'produce'|'review';preset?:StudioPreset};
export const STUDIO_INPUT_LIMIT=700;
/** Stable IDs only, never interpolate scene labels, notes, brief content, paths
 * or other film-authored data into the instruction. User text stays verbatim.
 * The current host supplies the artifact identity; this request never creates one.
 */
export function studioRequest(scope:StudioScope,input:string):VideoAgentRequest {
  const user=input.trim();
  if(!user||user.length>STUDIO_INPUT_LIMIT) throw new Error('Enter a revision of 1–700 characters.');
  let instruction:string;
  let context:Record<string,unknown>;
  switch(scope.kind){
    case 'scene':
      if(!isSceneId(scope.id)) throw new Error('Invalid scene identity.');
      context={studioScope:'scene',sceneId:scope.id};
      instruction='Work on the existing film, original version and native ratio. Read MotionProject if offered and the current scene list first. Target only scene ID '+scope.id+'. If it no longer exists, stop and ask; never substitute a different scene. Preserve other scenes, shared modules, scene order, timing, soundtrack and hand edits unless the user explicitly requests a related change. Read current hashes before writing, check the result, and report any scope expansion before making it.';
      break;
    case 'scene-asset':
      if(!isSceneId(scope.id)||!isFilmName(scope.name))throw new Error('Invalid scene or asset identity.');
      context={studioScope:'scene-asset',sceneId:scope.id,assetName:scope.name};
      instruction='Work only on existing scene ID '+scope.id+' using registered film asset '+scope.name+' in the original film and native ratio. Read MotionProject if offered, current scene list, scene source and asset record. If either exact identity is missing, stop and ask; never substitute. Inspect the asset before using it and respect its actual media type. A source mention is not evidence of actual use. Preserve other scenes, shared modules, scene order, timing, soundtrack, assets and manual edits unless the user explicitly requests a related change. If a shared change is necessary, explain and ask before expanding scope. Read exact current hashes, use guarded writes and inspect the changed scene. Do not import or overwrite assets or create another film. Report what was actually verified.';
      break;
    case 'asset':
      if(!isFilmName(scope.name)) throw new Error('Invalid film asset identity.');
      context={studioScope:'asset',assetName:scope.name};
      instruction='Use existing film asset '+scope.name+' from the current film; inspect it and current scene references first. Do not overwrite unrelated assets or scenes. Respect hand edits and verify rendering.';
      break;
    case 'library':
      context={studioScope:'library'};
      instruction='Find relevant user-uploaded assets with MotionAssets list if available. Import only the requested or user-confirmed asset IDs into this existing film using MotionAssets use, then register film asset documents. Do not create another film or change scenes without the user asking. If the tool is absent, ask the user to attach the asset.';
      break;
    case 'production':
      if(scope.mode!=='plan'&&scope.mode!=='produce'&&scope.mode!=='review') throw new Error('Invalid production mode.');
      if(scope.preset!==undefined&&!isStudioPreset(scope.preset))throw new Error('Invalid creative preset.');
      context={studioScope:'production',productionMode:scope.mode,...(scope.mode==='plan'&&scope.preset!==undefined?{preset:scope.preset}:{})};
      instruction=scope.mode==='review'
        ? 'Read-only quality review of the existing original film. Read reference/studio-quality.md and look.md. Inspect current film, timing and manual edits; run the native Motion check and inspect actual stills if permitted. Report confirmed errors, scene/time, impact and proposed fix; mark unchecked items and distinguish static evidence from playback/audio/export evidence. Check legibility, overlap, safe zones, data accuracy, motion rhythm, visual consistency, sound and export readiness. Do not edit, save, export, spawn agents or change project state. Ask before any fixes.'
        : scope.mode==='plan'
        ? 'Plan only for the existing film, original version and native ratio. Read MotionRuntime, MotionProject and the actual film documents. Propose a numbered storyboard with stable scene IDs, duration, narration, motion, shared visual rules, sound and acceptance checks. When the film already contains relevant assets, inspect their actual media and build a complete scene-to-asset map: exact scene IDs, exact scene module SHA-256 values, asset names, MIME types and exact asset-document SHA-256 values, role, purpose, treatment, timing, reason, preservation constraints, confidence, unused assets with reasons and open questions. Read MotionProject asset-plan-read first, then save the JSON-encoded plan as a proposal with asset-plan-save (planJson) using its exact revision. Do not import assets, edit film documents, change the brief or start production. If there are no project assets, explain that the user must import them first and do not save an empty plan. A proposal is not approved; only the project owner can approve it in Studio. Respect native Plan Mode; do not activate it yourself. Present the plan in DSH for user review. Read reference/studio-quality.md. '+PRESET_GUIDANCE[scope.preset??'auto']
        : 'Produce only an explicitly user-approved plan for this existing film, original version and native ratio. Read MotionRuntime, MotionProject and current film documents. If MotionProject asset-plan-read returns an approved plan, compare every scene ID, name, duration, scene module SHA-256 and asset name/MIME/document SHA-256 (which binds the exact asset ref) against the current film before writing; any mismatch makes it stale, so stop and ask for a fresh plan. A proposed or stale asset plan is never approval. If no saved asset plan exists, require an explicitly approved plan in the current conversation; otherwise ask first. Use only assigned assets and the specified scenes/treatments, do not force unused assets into the film, and preserve real UI, facts and manual edits. Honor native Plan Mode and approvals. If a native delegation tool is actually offered, assign independent scene proposals in parallel, at most three and within reported free capacity. Give each child the agreed visual rules and one stable scene scope; children return proposals only, never write film or shared files. Follow DSH native result delivery; do not poll or invent child results. If delegation is unavailable, denied or fails, work sequentially in the current Agent. The parent alone checks results and current hashes, integrates with guarded Motion writes, preserves unrelated manual edits, and verifies timing, rendering and sound using reference/studio-quality.md. Report incomplete work; never claim a render or export without checking it.';
      break;
    case 'brief':
      context={studioScope:'brief'};
      instruction='Read the existing film project brief using MotionProject read, if available. Update only user-confirmed brief fields using the returned revision. Do not change the actual scenes, timeline, or assets in this request. If the tool is unavailable, explain that.';
      break;
  }
  const request={title:scope.kind==='production'?(scope.mode==='plan'?'Plan video production':scope.mode==='review'?'Review video quality':'Execute video production'):scope.kind==='scene-asset'?'Use asset in selected scene':scope.kind==='scene'?'Revise selected scene':scope.kind==='brief'?'Update creative brief':scope.kind==='library'?'Find project assets':'Use project asset',text:user+'\n\n'+instruction,context};
  if(request.text.length>REQUEST_LIMITS.text || new TextEncoder().encode(JSON.stringify(request)).length>REQUEST_LIMITS.payloadBytes) throw new Error('Request is too long.');
  return request;
}

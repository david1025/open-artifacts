import { isSceneId, isFilmName } from './names.ts';
import { REQUEST_LIMITS, type VideoAgentRequest } from './requests/common.ts';
export type StudioScope = {kind:'scene';id:string}|{kind:'asset';name:string}|{kind:'library'}|{kind:'brief'};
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
    case 'asset':
      if(!isFilmName(scope.name)) throw new Error('Invalid film asset identity.');
      context={studioScope:'asset',assetName:scope.name};
      instruction='Use existing film asset '+scope.name+' from the current film; inspect it and current scene references first. Do not overwrite unrelated assets or scenes. Respect hand edits and verify rendering.';
      break;
    case 'library':
      context={studioScope:'library'};
      instruction='Find relevant user-uploaded assets with MotionAssets list if available. Import only the requested or user-confirmed asset IDs into this existing film using MotionAssets use, then register film asset documents. Do not create another film or change scenes without the user asking. If the tool is absent, ask the user to attach the asset.';
      break;
    case 'brief':
      context={studioScope:'brief'};
      instruction='Read the existing film project brief using MotionProject read, if available. Update only user-confirmed brief fields using the returned revision. Do not change the actual scenes, timeline, or assets in this request. If the tool is unavailable, explain that.';
      break;
  }
  const request={title:scope.kind==='scene'?'Revise selected scene':scope.kind==='brief'?'Update creative brief':scope.kind==='library'?'Find project assets':'Use project asset',text:user+'\n\n'+instruction,context};
  if(request.text.length>REQUEST_LIMITS.text || new TextEncoder().encode(JSON.stringify(request)).length>REQUEST_LIMITS.payloadBytes) throw new Error('Request is too long.');
  return request;
}

/** Creative presets are bounded guidance, not fixed footage or a second rendering system. */
export const STUDIO_PRESETS = ['auto','tech','promo','data','walkthrough'] as const;
export type StudioPreset = typeof STUDIO_PRESETS[number];
export const PRESET_GUIDANCE: Readonly<Record<StudioPreset,string>> = {
  auto:'Choose a bespoke visual narrative.',
  tech:'Lead with the verified news, explain what changed, show evidence and implications.',
  promo:'Show the product solving a real problem, demonstrate benefits, end with a truthful call to action.',
  data:'State the question, show sourced values with units and honest scales, explain the comparison and takeaway.',
  walkthrough:'Show real UI or clearly labelled reconstruction, animate actions and outcomes in order.',
};
export function isStudioPreset(value:unknown):value is StudioPreset {
  return typeof value==='string' && (STUDIO_PRESETS as readonly string[]).includes(value);
}
export interface ReviewPart { playStart:number; playDur:number }
export interface ReviewMoment { kind:'start'|'middle'|'end'; time:number }
export interface ReviewRow { index:number; short:boolean; moments:ReviewMoment[] }
/** Playback-time inspection points, including recut/split scenes. Not a rendered-frame check.
 * Interior samples stay away from the next scene boundary; tiny scenes use one sample.
 */
export function reviewMoments(parts:readonly ReviewPart[]):ReviewRow[] {
  return parts.flatMap((part,index)=>{
    const {playStart,playDur}=part;
    if(!Number.isFinite(playStart)||playStart<0||!Number.isFinite(playDur)||playDur<=0||!Number.isFinite(playStart+playDur))return [];
    const at=(fraction:number)=>playStart+playDur*fraction;
    const moments:ReviewMoment[]=playDur<0.12?[{kind:'middle',time:at(0.5)}]:[
      {kind:'start',time:at(0.1)},{kind:'middle',time:at(0.5)},{kind:'end',time:at(0.9)},
    ];
    return [{index,short:playDur<1,moments}];
  });
}

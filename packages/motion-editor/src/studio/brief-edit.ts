import { documentSha256 } from '@openartifactsai/live-store';
import { STUDIO_BRIEF_PATH, briefProblem, type StudioBrief } from '@openartifactsai/motion-core/studio-brief';
import type { DbWrite, JsonRecord } from '@openartifactsai/runtime';
export function briefWrite(before:JsonRecord|null, draft:StudioBrief):DbWrite{
  const problem=briefProblem(draft);
  if(problem)throw new Error(problem);
  if(before!==null&&briefProblem(before))throw new Error('Existing brief is invalid; cannot overwrite it.');
  return {op:'set',path:STUDIO_BRIEF_PATH,data:{...draft},ifMatch:before===null?null:documentSha256(before)};
}

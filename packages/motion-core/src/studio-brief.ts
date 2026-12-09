/** Non-executable, project-scoped creative memory. The film is still the only
 * source of truth for scene order, duration, dimensions, assets and rendering.
 */
export const STUDIO_BRIEF_PATH = 'studio/brief';
export const BRIEF_FIELDS = ['goal','audience','visualStyle','constraints','approvedDecisions','nextSteps'] as const;
export type BriefField = typeof BRIEF_FIELDS[number];
export type StudioBrief = { v: 1 } & Record<BriefField,string>;
export function emptyBrief(): StudioBrief {
  return { v:1, goal:'', audience:'', visualStyle:'', constraints:'', approvedDecisions:'', nextSteps:'' };
}
export function briefProblem(value: unknown): string | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return 'Project brief must be an object.';
  const b = value as Record<string,unknown>;
  if (b.v !== 1) return 'Project brief requires v: 1.';
  if (Object.keys(b).some(k => k !== 'v' && !BRIEF_FIELDS.includes(k as BriefField))) return 'Unexpected project brief field.';
  for (const field of BRIEF_FIELDS) {
    if (typeof b[field] !== 'string' || (b[field] as string).length > 4000) return field + ' must be text of at most 4000 characters.';
  }
  return null;
}
export function patchBrief(before: StudioBrief, patch: Record<string,unknown>): StudioBrief {
  if (Object.keys(patch).length === 0) throw new Error('Supply at least one brief field.');
  if (Object.keys(patch).some(k => !BRIEF_FIELDS.includes(k as BriefField))) throw new Error('Unexpected project brief field.');
  const after = { ...before, ...patch };
  const problem = briefProblem(after);
  if (problem) throw new Error(problem);
  return after as StudioBrief;
}

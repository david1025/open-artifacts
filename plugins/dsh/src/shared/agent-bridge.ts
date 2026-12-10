/** Optional host services, never a claim that the current model has a tool. */
export const RUNTIME_PATH = '/api/open-motion.runtime';
export const CAPABILITY_KEYS = ['agent','session','model','planning','goal','delegation','workflow','sessionMemory','sessionSearch','projectMemory'] as const;
export type CapabilityKey = typeof CAPABILITY_KEYS[number];
export type CapabilityState = 'detected' | 'not-detected' | 'built-in';
export interface RuntimeCapabilities {
  capabilities: Record<CapabilityKey, CapabilityState>;
  fallback: 'native-agent';
}
export interface RuntimeContext extends RuntimeCapabilities {
  session: { id: string; status: string | null; model: { provider: string; model: string; reasoningEffort?: string } | null };
  plan: { active: boolean; pending?: boolean } | null;
  goal: 'present' | 'none' | 'unknown';
  /** A read-only native tree capacity observation, never a reservation or permission. */
  team: { running:number; limit:number; free:number; suggestedParallelism:number } | null;
}

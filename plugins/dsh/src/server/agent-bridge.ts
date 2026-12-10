import { service, type DshContext, type DshAgent, type DshAgents, type DshToolExecution } from './dsh.ts';
import { RUNTIME_PATH, type RuntimeCapabilities, type RuntimeContext, type CapabilityState } from '../shared/agent-bridge.ts';
import type { DshRoute } from './dsh.ts';

/** Service lookup is lazy; optional Cordis services may mount or unload after setup.
 * A detected seam is NOT a proof of provider configuration, scoped tool visibility,
 * session authorization, or successful execution. Never auto-enable a host plugin.
 */
function methods(ctx: Pick<DshContext,'get'>, name: string, ...keys:string[]): CapabilityState {
  try {
    const value = ctx.get(name) as Record<string,unknown> | null | undefined;
    return value != null && keys.every(k=>typeof value[k] === 'function') ? 'detected' : 'not-detected';
  } catch { return 'not-detected'; }
}
type Context = Pick<DshContext,'get'>;
export function runtimeCapabilities(ctx: Context): RuntimeCapabilities {
  return { capabilities: {
    agent: methods(ctx,'agents','get'),
    session: methods(ctx,'sessionController','create','prompt','resolveAgent'),
    model: methods(ctx,'llm','prepareCall'),
    planning: methods(ctx,'planMode','get','set'),
    goal: methods(ctx,'goals','get'),
    delegation: methods(ctx,'subagents','startActivation') === 'detected' || methods(ctx,'subagents','start') === 'detected' ? 'detected' : 'not-detected',
    workflow: methods(ctx,'workflowEngine'),
    sessionMemory: methods(ctx,'sessionPersistence'),
    sessionSearch: methods(ctx,'sessionQuery'),
    projectMemory: 'built-in',
  }, fallback:'native-agent' };
}

function safely<T>(run:()=>T, fallback:T):T { try { return run(); } catch { return fallback; } }
function text(value:unknown):string|null { return typeof value==='string' && value.length>0 && value.length<=200 ? value : null; }

/** Only the caller's live agent; never resolve/resume a session or read another
 * session. Return minimal status fields, not goal objective, transcripts or secrets.
 */
export function runtimeContext(ctx: Context, exec: DshToolExecution | undefined): RuntimeContext {
  const id = text(exec?.agent?.id);
  if (!id) throw new Error('A native DSH agent session is required.');
  const agent = safely(()=>service<DshAgents>(ctx as DshContext,'agents')?.get?.(id), undefined);
  const model = safely(()=>agent?.model?.current?.(),undefined);
  const provider = text(model?.provider), name = text(model?.model), effort = text(model?.reasoningEffort);
  const plan = agent ? safely(()=>{
    const state=service<{get?(agent:DshAgent):unknown}>(ctx as DshContext,'planMode')?.get?.(agent) as {active?:unknown;pending?:unknown}|undefined;
    return typeof state?.active==='boolean' ? {active:state.active,...(typeof state.pending==='boolean'?{pending:state.pending}:{})} : null;
  },null) : null;
  const goal = agent ? safely(()=>{
    const svc=service<{get?(agent:DshAgent):unknown}>(ctx as DshContext,'goals');
    if(typeof svc?.get!=='function') return 'unknown' as const;
    return svc.get(agent) == null ? 'none' as const : 'present' as const;
  },'unknown' as const) : 'unknown';
  const team = agent ? safely(()=>{
    const svc=service<{capacityOf?(agent:DshAgent):unknown}>(ctx as DshContext,'subagents');
    const value=svc?.capacityOf?.(agent) as {running?:unknown;limit?:unknown}|undefined;
    const running=value?.running,limit=value?.limit;
    if(typeof running!=='number'||typeof limit!=='number'||!Number.isSafeInteger(running)||!Number.isSafeInteger(limit)||running<0||limit<0) return null;
    const free=Math.max(0,limit-running);
    return {running,limit,free,suggestedParallelism:Math.min(3,free)};
  },null) : null;
  return {...runtimeCapabilities(ctx),team,session:{id,status:text(agent?.status)??text(exec?.agent?.status),model:provider&&name?{provider,model:name,...(effort?{reasoningEffort:effort}:{})}:null},plan,goal};
}
export function registerRuntimeRoute(routes:{register(route:DshRoute):unknown},ctx:Context):void {
  routes.register({path:RUNTIME_PATH,methods:['GET'],requestBody:'buffered',async fetch(request){
    if(request.method!=='GET') return new Response(null,{status:405});
    return Response.json(runtimeCapabilities(ctx),{headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
  }});
}

export const RUNTIME_GUIDANCE = 'Open Motion uses the native DSH Agent loop. MotionRuntime reads capability hints and only the current session status; it does not grant tools or enable services. For simple films work directly. For complex films use the host planning, todo or delegation tools only if actually offered in this session and appropriate to the user request. Respect Plan Mode and its approval flow; do not toggle it, arm a goal or launch background work without user intent. If optional tools are absent or denied, continue in the current Agent with a short plan; do not emulate a separate agent loop. Delegated scene work must be isolated: give children a bounded task and shared design brief, have them return proposed code or findings, then the parent checks and writes through normal Motion tools and revision guards. Never permit concurrent writes to shared film state. MotionRuntime team is a read-only capacity observation, not a reservation. For production proposals use no more than three independent child tasks and never exceed the observed free slots; if capacity is unknown, use sequential work or the native tool’s own limits. Native child results arrive through the host; do not poll or launch a second scheduler. Native session search, when offered, obeys host permissions; MotionProject holds explicit confirmed project context, not a copy of all conversation history.';

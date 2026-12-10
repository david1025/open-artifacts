import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runtimeCapabilities, runtimeContext, registerRuntimeRoute } from '../src/server/agent-bridge.ts';
import { RUNTIME_PATH } from '../src/shared/agent-bridge.ts';
import type { DshRoute } from '../src/server/dsh.ts';

test('optional host capabilities are lazy and tolerate absent or throwing services',()=>{
  const services = new Map<string,unknown>();
  const ctx={get(name:string){if(name==='llm') throw new Error('not mounted'); return services.get(name);}};
  const initial=runtimeCapabilities(ctx);
  assert.equal(initial.capabilities.planning,'not-detected');
  assert.equal(initial.capabilities.delegation,'not-detected');
  assert.equal(initial.capabilities.model,'not-detected');
  assert.equal(initial.capabilities.projectMemory,'built-in');
  assert.equal(initial.fallback,'native-agent');
  services.set('planMode',{get(){},set(){}});
  services.set('subagents',{startActivation(){}});
  assert.equal(runtimeCapabilities(ctx).capabilities.planning,'detected');
  assert.equal(runtimeCapabilities(ctx).capabilities.delegation,'detected');
  services.set('subagents',{start(){}});
  assert.equal(runtimeCapabilities(ctx).capabilities.delegation,'detected');
  services.delete('planMode');
  services.set('subagents',{});
  assert.equal(runtimeCapabilities(ctx).capabilities.planning,'not-detected');
  assert.equal(runtimeCapabilities(ctx).capabilities.delegation,'not-detected');
});

test('only reads the actual calling live agent and exposes bounded native state',()=>{
  const agent={id:'a1',status:'running',model:{current:()=>({provider:'deepseek',model:'test',reasoningEffort:'high',apiKey:'secret'})}};
  const looked:string[]=[];
  let planReads=0,goalReads=0;
  const services:Record<string,unknown>={
    agents:{get(id:string){looked.push(id);return id===agent.id?agent:undefined;}},
    planMode:{get(a:unknown){assert.equal(a,agent);planReads++;return {active:true,pending:false,extra:'secret'};},set(){throw new Error('must not mutate');}},
    goals:{get(a:unknown){assert.equal(a,agent);goalReads++;return {objective:'private objective'};}},
    sessionController:{resolveAgent(){throw new Error('must not resume');},create(){throw new Error('must not create');},prompt(){throw new Error('must not prompt');}},
  };
  const ctx={get:(name:string)=>services[name]};
  const value=runtimeContext(ctx,{agent:{id:'a1',status:'idle'}});
  assert.deepEqual(looked,['a1']);
  assert.equal(planReads,1);assert.equal(goalReads,1);
  assert.deepEqual(value.session,{id:'a1',status:'running',model:{provider:'deepseek',model:'test',reasoningEffort:'high'}});
  assert.deepEqual(value.plan,{active:true,pending:false});
  assert.equal(value.goal,'present');
  assert.doesNotMatch(JSON.stringify(value),/secret|private objective/);
  assert.throws(()=>runtimeContext(ctx,undefined),/session is required/);
  const missing=runtimeContext(ctx,{agent:{id:'unknown',status:'idle'}});
  assert.equal(missing.plan,null);
  assert.equal(missing.goal,'unknown');
  assert.equal(missing.session.model,null);
  assert.equal(planReads,1);assert.equal(goalReads,1);
});

test('native read errors do not break creation fallback',()=>{
  const ctx={get(name:string){
    if(name==='agents') return {get:()=>({status:'idle',model:{current(){throw Error('unavailable');}}})};
    if(name==='planMode') return {get(){throw Error('unavailable');},set(){}};
    if(name==='goals') return {get(){throw Error('unavailable');}};
    return undefined;
  }};
  const value=runtimeContext(ctx,{agent:{id:'a1'}});
  assert.equal(value.plan,null);assert.equal(value.goal,'unknown');assert.equal(value.session.model,null);
  assert.equal(value.fallback,'native-agent');
});

test('diagnostic endpoint is read-only and returns no session data',async()=>{
  const routes:DshRoute[]=[];
  registerRuntimeRoute({register:r=>routes.push(r)},{get(name){return name==='agents'?{get(){throw new Error('must not read an agent');}}:undefined;}});
  assert.equal(routes.length,1);
  const route=routes[0]!;
  assert.equal(route.path,RUNTIME_PATH);
  assert.deepEqual(route.methods,['GET']);
  const result=await route.fetch(new Request('http://localhost'+RUNTIME_PATH+'?session=another'));
  assert.equal(result.status,200);
  assert.equal(result.headers.get('cache-control'),'no-store');
  const value=await result.json();
  assert.equal(value.capabilities.agent,'detected');
  assert.equal(Object.hasOwn(value,'session'),false);
  assert.equal((await route.fetch(new Request('http://localhost'+RUNTIME_PATH,{method:'POST'}))).status,405);
});

test('team capacity is scoped to the live caller and never reserves or starts children',()=>{
  const agent={status:'idle'};let capacity:unknown={running:2,limit:7};let reads=0;
  const ctx={get(name:string){
    if(name==='agents')return {get:(id:string)=>id==='a1'?agent:undefined};
    if(name==='subagents')return {capacityOf(a:unknown){assert.equal(a,agent);reads++;if(capacity instanceof Error)throw capacity;return capacity;},startActivation(){throw Error('must not spawn');}};
    return undefined;
  }};
  const exec={agent:{id:'a1'}};
  assert.deepEqual(runtimeContext(ctx,exec).team,{running:2,limit:7,free:5,suggestedParallelism:3});
  capacity={running:5,limit:3};
  assert.deepEqual(runtimeContext(ctx,exec).team,{running:5,limit:3,free:0,suggestedParallelism:0});
  capacity={running:-1,limit:3};assert.equal(runtimeContext(ctx,exec).team,null);
  capacity={running:1.5,limit:3};assert.equal(runtimeContext(ctx,exec).team,null);
  capacity=Error('not available');assert.equal(runtimeContext(ctx,exec).team,null);
  assert.equal(runtimeContext(ctx,{agent:{id:'other'}}).team,null);
  assert.equal(reads,5);
});

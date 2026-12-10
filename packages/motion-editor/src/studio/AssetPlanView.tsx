import { useEffect,useMemo,useState } from 'react';
import { documentSha256 } from '@openartifactsai/live-store';
import type { JsonRecord } from '@openartifactsai/runtime';
import { sceneModuleName } from '@openartifactsai/motion-core';
import { STUDIO_ASSET_PLAN_PATH,assetPlanMatchesSnapshot,assetPlanImpact,assetPlanProblem,type AssetPlanStatus,type StudioAssetPlan } from '@openartifactsai/motion-core/studio-asset-plan';
import { ChromeButton } from '@openartifactsai/editor-kit/react';
import { storedFilmDocuments } from '../host/live-film.ts';
import { maybeSession } from '../host/session.ts';
import { useWorking } from '../stores/working.ts';
import { useFilm } from '../stores/film.ts';
import { assetPlanWrite } from './asset-plan-edit.ts';
import { studioWords } from './words.ts';

type Loaded={state:'ready';raw:JsonRecord|null}|{state:'loading'|'error'};
const roleLabel=(role:string,w:ReturnType<typeof studioWords>)=>w.assetPlanRoles[role as keyof typeof w.assetPlanRoles]??role;
export function AssetPlanView({disabled=false,onExecute}:{disabled?:boolean;onExecute:()=>void}){
  const w=studioWords();
  const [loaded,setLoaded]=useState<Loaded>({state:'loading'});
  const [refresh,setRefresh]=useState(0);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const film=useFilm(s=>s.film);
  const scenesFile=useFilm(s=>s.scenes);
  const readOnly=useWorking(s=>s.readOnlyReason!==null||s.sync!=='live');
  const active=useWorking(s=>s.activity==='working'||s.waitsOnYou);
  const canAsk=useWorking(s=>s.canAsk);
  const host=maybeSession();
  useEffect(()=>{
    const db=maybeSession()?.db;
    if(!db){setLoaded({state:'error'});return;}
    let live=true,generation=0;
    const read=async()=>{
      const n=++generation;
      try{
        const raw=await db.get(STUDIO_ASSET_PLAN_PATH);
        if(live&&n===generation)setLoaded(raw!==null&&assetPlanProblem(raw)?{state:'error'}:{state:'ready',raw});
      }catch{if(live&&n===generation)setLoaded({state:'error'});}
    };
    const stop=db.onChange(e=>{if(e.resync||Object.hasOwn(e.changes,STUDIO_ASSET_PLAN_PATH))void read();});
    void read();
    return()=>{live=false;stop();};
  },[refresh]);
  const plan=loaded.state==='ready'&&loaded.raw!==null?loaded.raw as unknown as StudioAssetPlan:null;
  const currentScenes=useMemo(()=> (scenesFile?.scenes??[]).map(scene=>{
    const raw=storedFilmDocuments().get('modules/'+sceneModuleName(scene.id));
    const sourceHash=raw&&typeof raw==='object'&&!Array.isArray(raw)?documentSha256(raw as JsonRecord):'';
    return {id:scene.id,name:scene.name,dur:scene.dur,sourceHash};
  }),[scenesFile]);
  const currentAssets=useMemo(()=> (film?.assets??[]).map(a=>{const raw=storedFilmDocuments().get('assets/'+a.name);const sourceHash=raw&&typeof raw==='object'&&!Array.isArray(raw)?documentSha256(raw as JsonRecord):'';return {name:a.name,mime:a.mime,sourceHash};}),[film]);
  const current=!!plan&&assetPlanMatchesSnapshot(plan,currentScenes,currentAssets);
  const impact=plan&&!current?assetPlanImpact(plan,currentScenes,currentAssets):null;
  const canWrite=!!host&&host.canEdit&&host.viewer.role==='owner'&&!host.inline&&!readOnly&&!active&&!disabled&&!busy;
  const setStatus=async(status:AssetPlanStatus)=>{
    if(!plan||loaded.state!=='ready'||!canWrite||(status==='approved'&&!current)||busy)return;
    const live=maybeSession();
    if(!live?.canEdit||live.viewer.role!=='owner'||useWorking.getState().sync!=='live'||useWorking.getState().activity==='working'||useWorking.getState().waitsOnYou)return;
    setBusy(true);setMessage('');
    try{
      await live.db.write([assetPlanWrite(loaded.raw,plan,status)]);
      setMessage(status==='approved'?w.assetPlanApprovedSaved:w.assetPlanRevoked);
      setRefresh(n=>n+1);
    }catch(e){setMessage((e as {code?:unknown})?.code==='conflict'?w.assetPlanConflict:w.saveFailed);}
    finally{setBusy(false);}
  };
  return <section className="flex flex-col gap-3" data-motion-asset-plan="">
    <div className="flex items-center justify-between gap-2"><div><h3 className="text-[13px] font-medium">{w.assetPlanTitle}</h3><p className="text-[11px] text-chrome-muted">{w.assetPlanHint}</p></div><ChromeButton disabled={busy} onClick={()=>setRefresh(n=>n+1)}>{w.refresh}</ChromeButton></div>
    {loaded.state==='loading'?<p role="status" className="text-[12px] text-chrome-muted">{w.assetPlanLoading}</p>:loaded.state==='error'?<p role="alert" className="text-[12px] text-chrome-muted">{w.assetPlanError}</p>:!plan?<div className="rounded border border-chrome-line p-3"><p className="text-[12px]">{w.assetPlanEmpty}</p><p className="mt-1 text-[11px] text-chrome-muted">{w.assetPlanNeedAssets}: {currentAssets.length}</p></div>:<>
      <div className="rounded border border-chrome-line p-3 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-[13px]">{plan.title}</strong><span className={'rounded px-2 py-1 text-[10px] '+(plan.status==='approved'?'bg-chrome-hover text-chrome-fg':'bg-chrome text-chrome-muted')}>{plan.status==='approved'?w.assetPlanApproved:w.assetPlanProposed}</span></div>
        <p className="whitespace-pre-wrap break-words text-[12px]">{plan.summary}</p>
        <div className="text-[11px] text-chrome-muted">{plan.assignments.length} {w.assetPlanAssignments} · {plan.assetSnapshot.length} {w.assets} · {plan.sceneSnapshot.length} {w.scenes}</div>
        {film&&!current&&<p role="alert" className="text-[11px] text-chrome-muted">{w.assetPlanStale}</p>}
        {film&&impact&&<div className="rounded border border-chrome-line p-2 text-[11px] flex flex-col gap-1 break-words"><strong>{w.assetImpactTitle}</strong><p className="text-chrome-muted">{w.assetImpactHint}</p><p>{w.assetImpactChanged}: {impact.changedAssets.join(', ')||'—'}</p><p>{w.assetImpactAdded}: {impact.addedAssets.join(', ')||'—'}</p><p>{w.assetImpactRemoved}: {impact.removedAssets.join(', ')||'—'}</p><p>{w.assetImpactScenes}: {impact.affectedSceneIds.join(', ')||'—'}</p>{impact.removedScenes.length>0&&<p>{w.assetImpactRemovedScenes}: {impact.removedScenes.join(', ')}</p>}{impact.globalImpact&&<p role="status">{w.assetImpactGlobal}</p>}</div>}
        {plan.sceneSnapshot.map(scene=>{
          const assignments=plan.assignments.filter(a=>a.sceneId===scene.id);
          if(!assignments.length)return null;
          return <div key={scene.id} className="border-t border-chrome-line pt-2">
            <div className="mb-1 text-[12px] font-medium">{scene.name} · {scene.dur.toFixed(1)}s <span className="font-normal text-chrome-muted">({scene.id})</span></div>
            {assignments.map(a=><div key={scene.id+':'+a.assetName} className="mb-2 rounded bg-chrome-hover p-2">
              <div className="flex flex-wrap items-center justify-between gap-1"><strong className="break-all text-[11px]">{a.assetName}</strong><span className="text-[10px] text-chrome-muted">{roleLabel(a.role,w)} · {w.assetPlanConfidence}: {a.confidence}</span></div>
              <p className="mt-1 text-[11px]">{a.purpose}</p>
              <p className="mt-1 whitespace-pre-wrap break-words text-[11px] text-chrome-muted">{w.assetPlanTreatment}: {a.treatment}</p>
              <p className="mt-1 text-[11px] text-chrome-muted">{w.assetPlanTiming}: {a.timing}</p>
              <p className="mt-1 whitespace-pre-wrap break-words text-[11px] text-chrome-muted">{w.assetPlanReason}: {a.reason}</p>
              {a.preserve.length>0&&<p className="mt-1 whitespace-pre-wrap break-words text-[11px] text-chrome-muted">{w.assetPlanPreserve}: {a.preserve.join('；')}</p>}
            </div>)}
          </div>;
        })}
        {plan.assignments.filter(a=>a.sceneId===null).length>0&&<div className="border-t border-chrome-line pt-2"><div className="mb-1 text-[12px] font-medium">{w.assetPlanFilmWide}</div>{plan.assignments.filter(a=>a.sceneId===null).map(a=><div key={a.assetName} className="mb-2 rounded bg-chrome-hover p-2"><strong className="text-[11px]">{a.assetName}</strong><p className="text-[11px]">{a.purpose}</p><p className="text-[11px] text-chrome-muted">{a.treatment}</p></div>)}</div>}
        {plan.unusedAssets.length>0&&<div className="border-t border-chrome-line pt-2"><div className="mb-1 text-[12px] font-medium">{w.assetPlanUnused}</div>{plan.unusedAssets.map(a=><p key={a.assetName} className="text-[11px] text-chrome-muted">{a.assetName} — {a.reason}</p>)}</div>}
        {plan.openQuestions.length>0&&<div className="border-t border-chrome-line pt-2"><div className="mb-1 text-[12px] font-medium">{w.assetPlanQuestions}</div>{plan.openQuestions.map((q,i)=><p key={i} className="text-[11px] text-chrome-muted">{i+1}. {q}</p>)}</div>}
        <div className="flex flex-wrap gap-2 border-t border-chrome-line pt-2">
          {plan.status==='proposed'?<ChromeButton disabled={!canWrite||!current} onClick={()=>void setStatus('approved')}>{w.assetPlanApprove}</ChromeButton>:<ChromeButton disabled={!canWrite} onClick={()=>void setStatus('proposed')}>{w.assetPlanRevoke}</ChromeButton>}
          {plan.status==='approved'&&<ChromeButton disabled={!current||disabled||readOnly||active||!canAsk} onClick={onExecute}>{w.assetPlanExecute}</ChromeButton>}
        </div>
      </div>
    </>}
    {message&&<p role="status" className="text-[11px] text-chrome-muted">{message}</p>}
  </section>;
}

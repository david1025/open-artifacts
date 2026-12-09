import { useEffect, useRef, useState, type ReactElement } from 'react';
import { isSceneId, isFilmName, type FilmAsset } from '@openartifactsai/motion-core';
import { BRIEF_FIELDS, STUDIO_BRIEF_PATH, briefProblem, type StudioBrief } from '@openartifactsai/motion-core/studio-brief';
import { studioRequest, STUDIO_INPUT_LIMIT, type StudioScope } from '@openartifactsai/motion-core/studio-request';
import { ChromeButton } from '@openartifactsai/editor-kit/react';
import { sendAgentRequest } from '../agent/send.ts';
import { pause, seekTo } from '../engine/actions.ts';
import { assetUrl } from '../host/assets.ts';
import { maybeSession } from '../host/session.ts';
import { selectParts, useFilm } from '../stores/film.ts';
import { useWorking } from '../stores/working.ts';
import { useVersions } from '../versions/store.ts';
import { studioWords } from './words.ts';

type Tab='scenes'|'assets'|'brief';
const NO_ASSETS:FilmAsset[]=[];
const NO_BRIEF={state:'loading' as const};
type BriefState=typeof NO_BRIEF|{state:'empty'|'error'}|{state:'ready';data:StudioBrief};

function BriefView(){
  const w=studioWords();
  const [value,setValue]=useState<BriefState>(NO_BRIEF);
  const [refresh,setRefresh]=useState(0);
  useEffect(()=>{
    const db=maybeSession()?.db;
    if(!db){setValue({state:'error'});return;}
    let live=true, generation=0;
    const read=async()=>{
      const n=++generation;
      try{
        const data=await db.get(STUDIO_BRIEF_PATH);
        if(!live||n!==generation)return;
        setValue(data===null?{state:'empty'}:briefProblem(data)?{state:'error'}:{state:'ready',data:data as unknown as StudioBrief});
      }catch{if(live&&n===generation)setValue({state:'error'});}
    };
    setValue(NO_BRIEF);
    const stop=db.onChange(event=>{if(event.resync||Object.hasOwn(event.changes,STUDIO_BRIEF_PATH))void read();});
    void read();
    return()=>{live=false;stop();};
  },[refresh]);
  return <div className="flex flex-col gap-3">
    <div className="flex justify-end"><ChromeButton onClick={()=>setRefresh(n=>n+1)}>{w.refresh}</ChromeButton></div>
    {value.state==='ready'?<dl className="flex flex-col gap-3">{BRIEF_FIELDS.map(field=><div key={field}><dt className="text-[11px] text-chrome-muted">{w.fields[field]}</dt><dd className="m-0 whitespace-pre-wrap break-words text-[12px]">{value.data[field]||'—'}</dd></div>)}</dl>:<p role="status" className="text-[12px] text-chrome-muted">{value.state==='loading'?w.briefLoading:value.state==='empty'?w.briefEmpty:w.briefError}</p>}
  </div>;
}

function AssetPreview({asset}:{asset:FilmAsset}){
  // The film may contain code or data authored by others. Preview only passive
  // raster media; never embed SVG, HTML, remote URLs or active documents.
  const url=assetUrl(asset.ref);
  if(url && ['image/png','image/jpeg','image/webp','image/gif'].includes(asset.mime) &&
    (!url.startsWith('data:')||url.startsWith('data:'+asset.mime+';base64,'))){
    return <img src={url} alt="" loading="lazy" className="size-12 shrink-0 rounded object-contain bg-chrome-hover"/>;
  }
  return <span className="flex size-12 shrink-0 items-center justify-center rounded bg-chrome-hover text-[10px] text-chrome-muted">{asset.mime.split('/')[0]}</span>;
}
export function StudioPanel():ReactElement{
  const w=studioWords();
  const [tab,setTab]=useState<Tab>('scenes');
  const [scene,setScene]=useState<string|null>(null);
  const [asset,setAsset]=useState<string|null>(null);
  const [draft,setDraft]=useState('');
  const [busy,setBusy]=useState(false);
  const locked=useRef(false);
  const [message,setMessage]=useState('');
  const parts=useFilm(selectParts);
  const assets=useFilm(s=>s.film?.assets??NO_ASSETS);
  const canAsk=useWorking(s=>s.canAsk);
  const available=useWorking(s=>s.available);
  const readOnly=useWorking(s=>s.readOnlyReason!==null);
  const activity=useWorking(s=>s.activity);
  const waiting=useWorking(s=>s.waitsOnYou);
  const variant=useVersions(s=>s.view.version!==null||s.view.ratio!==null||s.grid);
  const selectable=parts.filter(p=>!p.piece&&isSceneId(p.key));
  const validScene=scene!==null&&selectable.some(p=>p.key===scene);
  const validAsset=asset===null||assets.some(a=>a.name===asset);
  const scope:StudioScope|null=tab==='brief'?{kind:'brief'}:variant?null:tab==='scenes'?(validScene?{kind:'scene',id:scene!}:null):validAsset?(asset===null?{kind:'library'}:{kind:'asset',name:asset}):null;
  const enabled=!readOnly&&canAsk&&scope!==null&&draft.trim()!==''&&!busy;
  const send=async()=>{
    if(!scope||!enabled||locked.current)return;
    // Re-check the live stores on click, not the earlier rendered list.
    const current=useVersions.getState();
    const state=useWorking.getState();
    if(state.readOnlyReason!==null||!state.canAsk)return;
    if(scope.kind!=='brief'&&(current.view.version!==null||current.view.ratio!==null||current.grid)){setMessage(w.variant);return;}
    if(scope.kind==='scene'&&!selectParts(useFilm.getState()).some(p=>p.key===scope.id&&!p.piece)){setMessage(w.stale);return;}
    if(scope.kind==='asset'&&!useFilm.getState().film?.assets.some(a=>a.name===scope.name)){setMessage(w.stale);return;}
    locked.current=true;setBusy(true);setMessage('');
    try{
      const request=studioRequest(scope,draft);
      const result=await sendAgentRequest(request);
      setMessage(result==='sent'?w.sent:result==='copied'?w.copied:w.failed);
      if(result!=='failed')setDraft('');
    }catch(error){setMessage(error instanceof Error?error.message:w.failed);}
    finally{locked.current=false;setBusy(false);}
  };
  return <div className="flex min-h-full flex-col gap-3 p-3" data-motion-studio-panel="">
    <div className="flex gap-1" role="group" aria-label={w.title}>{(['scenes','assets','brief'] as const).map(k=><button key={k} type="button" aria-pressed={tab===k} disabled={busy} className={'flex-1 rounded px-2 py-1.5 text-[12px] '+(tab===k?'bg-chrome-hover font-medium':'text-chrome-muted hover:bg-chrome-hover')} onClick={()=>{setTab(k);setMessage('');}}>{w[k]}</button>)}</div>
    {tab==='scenes'&&<div className="flex flex-col gap-2"><p className="text-[11px] text-chrome-muted">{w.selectScene}</p>{parts.length===0?<p className="text-[12px] text-chrome-muted">{w.noScenes}</p>:parts.map((p,i)=><button type="button" key={i} disabled={busy} aria-pressed={scene!==null&&scene===p.key&&!p.piece} className={'flex items-center gap-2 rounded border border-chrome-line p-2 text-left text-[12px] '+(scene!==null&&scene===p.key&&!p.piece?'bg-chrome-hover':'')} onClick={()=>{pause();seekTo(p.playStart);setScene(!p.piece&&isSceneId(p.key)?p.key:null);setMessage(!p.piece&&isSceneId(p.key)?'':w.sceneInvalid);}}><span className="shrink-0 tabular-nums text-chrome-muted">{String(i+1).padStart(2,'0')}</span><span className="min-w-0 flex-1 break-words">{p.label}</span><span className="shrink-0 tabular-nums text-chrome-muted">{p.playDur.toFixed(1)}s</span></button>)}</div>}
    {tab==='assets'&&<div className="flex flex-col gap-2"><p className="text-[11px] text-chrome-muted">{w.selectAsset}</p><button type="button" aria-pressed={asset===null} disabled={busy} className={'rounded border border-chrome-line p-2 text-left text-[12px] '+(asset===null?'bg-chrome-hover':'')} onClick={()=>setAsset(null)}>{w.library}</button>{assets.length===0?<p className="text-[12px] text-chrome-muted">{w.noAssets}</p>:assets.map(a=><button type="button" key={a.name} disabled={busy||!isFilmName(a.name)} aria-pressed={asset===a.name} className={'flex items-center gap-2 rounded border border-chrome-line p-2 text-left '+(asset===a.name?'bg-chrome-hover':'')} onClick={()=>setAsset(a.name)}><AssetPreview asset={a}/><span className="min-w-0 break-words text-[12px]">{a.name}<small className="block text-chrome-muted">{a.mime}</small></span></button>)}</div>}
    {tab==='brief'&&<BriefView/>}
    <div className="mt-auto flex flex-col gap-2 border-t border-chrome-line pt-3">
      <p className="text-[11px] text-chrome-muted">{w.hint}</p>
      {variant&&tab!=='brief'&&<p role="status" className="text-[11px] text-chrome-muted">{w.variant}</p>}
      {(readOnly||!canAsk)&&<p role="status" className="text-[11px] text-chrome-muted">{w.readonly}</p>}
      {(activity==='working'||waiting)&&<p role="status" className="text-[11px] text-chrome-muted">{w.wait}</p>}
      <textarea aria-label={w.placeholder} placeholder={w.placeholder} value={draft} maxLength={STUDIO_INPUT_LIMIT} rows={4} disabled={busy||readOnly||!canAsk} onChange={e=>setDraft(e.currentTarget.value)} className="w-full resize-y rounded border border-chrome-line bg-chrome p-2 text-[12px]"/>
      <ChromeButton disabled={!enabled} onClick={()=>void send()}>{busy?w.busy:available?w.send:w.copy}</ChromeButton>
      {message&&<p role="status" className="break-words text-[11px] text-chrome-muted">{message}</p>}
    </div>
  </div>;
}

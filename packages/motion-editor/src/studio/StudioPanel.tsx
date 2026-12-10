import { useRef, useState, type ReactElement } from 'react';
import { isSceneId, isFilmName, type FilmAsset } from '@openartifactsai/motion-core';
import { BriefView } from './BriefView.tsx';
import { STUDIO_ASSET_ACCEPT, studioAssetMime, assetImportWrite } from './asset-import.ts';
import { storedFilmDocuments, writeStudioAssets } from '../host/live-film.ts';
import { STUDIO_PRESETS, reviewMoments, type StudioPreset } from '@openartifactsai/motion-core/studio-quality';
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

type Tab='scenes'|'assets'|'brief'|'production';
const NO_ASSETS:FilmAsset[]=[];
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
  const [productionMode,setProductionMode]=useState<'plan'|'produce'|'review'>('plan');
  const [preset,setPreset]=useState<StudioPreset>('auto');
  const [scene,setScene]=useState<string|null>(null);
  const [asset,setAsset]=useState<string|null>(null);
  const [draft,setDraft]=useState('');
  const [busy,setBusy]=useState(false);
  const locked=useRef(false);
  const [message,setMessage]=useState('');
  const [importing,setImporting]=useState(false);
  const uploadLock=useRef(false);
  const picker=useRef<HTMLInputElement>(null);
  const parts=useFilm(selectParts);
  const assets=useFilm(s=>s.film?.assets??NO_ASSETS);
  const canAsk=useWorking(s=>s.canAsk);
  const available=useWorking(s=>s.available);
  const readOnly=useWorking(s=>s.readOnlyReason!==null);
  const activity=useWorking(s=>s.activity);
  const sync=useWorking(s=>s.sync);
  const waiting=useWorking(s=>s.waitsOnYou);
  const variant=useVersions(s=>s.view.version!==null||s.view.ratio!==null||s.grid);
  const selectable=parts.filter(p=>!p.piece&&isSceneId(p.key));
  const validScene=scene!==null&&selectable.some(p=>p.key===scene);
  const validAsset=asset===null||assets.some(a=>a.name===asset);
  const scope:StudioScope|null=tab==='brief'?{kind:'brief'}:variant?null:tab==='production'?{kind:'production',mode:productionMode,...(productionMode==='plan'?{preset}:{})}:tab==='scenes'?(validScene?{kind:'scene',id:scene!}:null):validAsset?(asset===null?{kind:'library'}:{kind:'asset',name:asset}):null;
  const enabled=!readOnly&&canAsk&&scope!==null&&draft.trim()!==''&&!busy&&!importing&&(tab!=='production'||(activity!=='working'&&!waiting&&sync==='live'));
  const canImport=!readOnly&&!variant&&activity!=='working'&&sync==='live'&&!!maybeSession()?.assets&&!busy&&!importing;
  const importFiles=async(files:File[])=>{
    const host=maybeSession();
    if(!canImport||!host?.assets||uploadLock.current||locked.current)return;
    uploadLock.current=true;setImporting(true);setMessage('');
    let done=0;const errors:string[]=[];
    try{for(const file of files.slice(0,12)){
      try{
        const state=useWorking.getState(),view=useVersions.getState();
        if(state.sync!=='live'||state.readOnlyReason!==null||state.activity==='working'||view.view.version!==null||view.view.ratio!==null||view.grid)throw Error(w.importBlocked);
        const mime=studioAssetMime(file,host.assets.maxBytes);
        const receipt=await host.assets.upload(new Blob([file],{type:mime}),{name:file.name});
        const next=assetImportWrite(file,receipt,storedFilmDocuments());
        const after=useVersions.getState();
        if(after.view.version!==null||after.view.ratio!==null||after.grid||useWorking.getState().activity==='working'||useWorking.getState().readOnlyReason!==null)throw Error(w.importBlocked);
        if(next.write)await writeStudioAssets([next.write]);
        setAsset(next.name);done++;
      }catch(e){errors.push(file.name+': '+(e instanceof Error?e.message:w.saveFailed));}
    }}finally{setImporting(false);uploadLock.current=false;setMessage([w.imported(done),...(files.length>12?[w.importLimit]:[]),...errors].join('\n'));}
  };
  const send=async()=>{
    if(!scope||!enabled||locked.current||uploadLock.current)return;
    // Re-check the live stores on click, not the earlier rendered list.
    const current=useVersions.getState();
    const state=useWorking.getState();
    if(state.readOnlyReason!==null||!state.canAsk)return;
    if(scope.kind!=='brief'&&(current.view.version!==null||current.view.ratio!==null||current.grid)){setMessage(w.variant);return;}
    if(scope.kind==='production'&&(state.activity==='working'||state.waitsOnYou||state.sync!=='live')){setMessage(w.productionBlocked);return;}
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
    <div className="flex gap-1" role="group" aria-label={w.title}>{(['scenes','assets','brief','production'] as const).map(k=><button key={k} type="button" aria-pressed={tab===k} disabled={busy||importing} className={'flex-1 rounded px-2 py-1.5 text-[12px] '+(tab===k?'bg-chrome-hover font-medium':'text-chrome-muted hover:bg-chrome-hover')} onClick={()=>{setTab(k);setMessage('');}}>{w[k]}</button>)}</div>
    {tab==='scenes'&&<div className="flex flex-col gap-2"><p className="text-[11px] text-chrome-muted">{w.selectScene}</p>{parts.length===0?<p className="text-[12px] text-chrome-muted">{w.noScenes}</p>:parts.map((p,i)=><button type="button" key={i} disabled={busy} aria-pressed={scene!==null&&scene===p.key&&!p.piece} className={'flex items-center gap-2 rounded border border-chrome-line p-2 text-left text-[12px] '+(scene!==null&&scene===p.key&&!p.piece?'bg-chrome-hover':'')} onClick={()=>{pause();seekTo(p.playStart);setScene(!p.piece&&isSceneId(p.key)?p.key:null);setMessage(!p.piece&&isSceneId(p.key)?'':w.sceneInvalid);}}><span className="shrink-0 tabular-nums text-chrome-muted">{String(i+1).padStart(2,'0')}</span><span className="min-w-0 flex-1 break-words">{p.label}</span><span className="shrink-0 tabular-nums text-chrome-muted">{p.playDur.toFixed(1)}s</span></button>)}</div>}
    {tab==='assets'&&<div className="flex flex-col gap-2"><p className="text-[11px] text-chrome-muted">{w.selectAsset}</p><input ref={picker} type="file" multiple hidden accept={STUDIO_ASSET_ACCEPT} onChange={e=>{const files=Array.from(e.currentTarget.files||[]);e.currentTarget.value='';void importFiles(files);}}/><ChromeButton disabled={!canImport} onClick={()=>picker.current?.click()}>{importing?w.busy:w.importAssets}</ChromeButton><p className="text-[11px] text-chrome-muted">{w.importHint}</p><button type="button" aria-pressed={asset===null} disabled={busy||importing} className={'rounded border border-chrome-line p-2 text-left text-[12px] '+(asset===null?'bg-chrome-hover':'')} onClick={()=>setAsset(null)}>{w.library}</button>{assets.length===0?<p className="text-[12px] text-chrome-muted">{w.noAssets}</p>:assets.map(a=><button type="button" key={a.name} disabled={busy||importing||!isFilmName(a.name)} aria-pressed={asset===a.name} className={'flex items-center gap-2 rounded border border-chrome-line p-2 text-left '+(asset===a.name?'bg-chrome-hover':'')} onClick={()=>setAsset(a.name)}><AssetPreview asset={a}/><span className="min-w-0 break-words text-[12px]">{a.note||a.name}<small className="block text-chrome-muted break-all">{a.name} · {a.mime}</small></span></button>)}</div>}
    {tab==='production'&&<div className="flex flex-col gap-2"><p className="text-[11px] text-chrome-muted">{w.productionHint}</p>{(['plan','produce','review'] as const).map(mode=><button key={mode} type="button" aria-pressed={productionMode===mode} disabled={busy||importing} className={'rounded border border-chrome-line p-2 text-left text-[12px] '+(productionMode===mode?'bg-chrome-hover':'')} onClick={()=>{setProductionMode(mode);setDraft(mode==='review'?w.reviewDefault:'');setMessage('');}}><span className="block font-medium">{mode==='plan'?w.productionPlan:mode==='review'?w.qualityReview:w.productionExecute}</span><span className="block text-[11px] text-chrome-muted">{mode==='plan'?w.productionPlanHint:mode==='review'?w.qualityReviewHint:w.productionExecuteHint}</span></button>)}{productionMode==='plan'&&<label className="flex flex-col gap-1 text-[11px] text-chrome-muted">{w.presetLabel}<select className="rounded border border-chrome-line bg-chrome p-2 text-[12px]" value={preset} disabled={busy||importing} onChange={e=>setPreset(e.currentTarget.value as StudioPreset)}>{STUDIO_PRESETS.map(p=><option key={p} value={p}>{w.presets[p]}</option>)}</select></label>}{productionMode==='review'&&<div className="flex flex-col gap-1"><p className="text-[11px] text-chrome-muted">{w.reviewSamples}</p>{reviewMoments(parts).map(r=><div key={r.index} className="rounded border border-chrome-line p-2 text-[11px]"><div className="break-words">{parts[r.index]?.label} · {parts[r.index]?.playDur.toFixed(2)}s {r.short&&<span className="text-chrome-muted">{w.shortScene}</span>}</div><div className="mt-1 flex flex-wrap gap-1">{r.moments.map(m=><button type="button" key={m.kind} className="rounded border border-chrome-line px-2 py-1 hover:bg-chrome-hover" onClick={()=>{pause();seekTo(m.time);}}>{w.reviewMoment[m.kind]} {m.time.toFixed(2)}s</button>)}</div></div>)}</div>}{(sync!=='live'||activity==='working'||waiting)&&<p role="status" className="text-[11px] text-chrome-muted">{w.productionBlocked}</p>}</div>}
    <div hidden={tab!=='brief'}><BriefView/></div>
    <div className="mt-auto flex flex-col gap-2 border-t border-chrome-line pt-3">
      <p className="text-[11px] text-chrome-muted">{w.hint}</p>
      {variant&&tab!=='brief'&&<p role="status" className="text-[11px] text-chrome-muted">{w.variant}</p>}
      {(readOnly||!canAsk)&&<p role="status" className="text-[11px] text-chrome-muted">{w.readonly}</p>}
      {(activity==='working'||waiting)&&<p role="status" className="text-[11px] text-chrome-muted">{w.wait}</p>}
      <textarea aria-label={w.placeholder} placeholder={w.placeholder} value={draft} maxLength={STUDIO_INPUT_LIMIT} rows={4} disabled={busy||importing||readOnly||!canAsk} onChange={e=>setDraft(e.currentTarget.value)} className="w-full resize-y rounded border border-chrome-line bg-chrome p-2 text-[12px]"/>
      <ChromeButton disabled={!enabled} onClick={()=>void send()}>{busy?w.busy:available?w.send:w.copy}</ChromeButton>
      {message&&<p role="status" className="whitespace-pre-wrap break-words text-[11px] text-chrome-muted">{message}</p>}
    </div>
  </div>;
}

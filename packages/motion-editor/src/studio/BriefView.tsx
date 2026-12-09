import { useEffect,useRef,useState } from 'react';
import { documentSha256 } from '@openartifactsai/live-store';
import { BRIEF_FIELDS,STUDIO_BRIEF_PATH,briefProblem,emptyBrief,type StudioBrief } from '@openartifactsai/motion-core/studio-brief';
import type { JsonRecord } from '@openartifactsai/runtime';
import { ChromeButton } from '@openartifactsai/editor-kit/react';
import { maybeSession } from '../host/session.ts';
import { useWorking } from '../stores/working.ts';
import { briefWrite } from './brief-edit.ts';
import { studioWords } from './words.ts';
type Loaded={state:'ready';raw:JsonRecord|null}|{state:'loading'|'error'};
const revision=(raw:JsonRecord|null)=>raw===null?null:documentSha256(raw);
export function BriefView(){
  const w=studioWords();
  const [loaded,setLoaded]=useState<Loaded>({state:'loading'});
  const [refresh,setRefresh]=useState(0);
  const [editing,setEditing]=useState<{base:JsonRecord|null;draft:StudioBrief}|null>(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const locked=useRef(false);
  const readOnly=useWorking(s=>s.readOnlyReason!==null||s.sync!=='live');
  const active=useWorking(s=>s.activity==='working');
  useEffect(()=>{
    const db=maybeSession()?.db;
    if(!db){setLoaded({state:'error'});return;}
    let live=true,generation=0;
    const read=async()=>{
      const n=++generation;
      try{
        const raw=await db.get(STUDIO_BRIEF_PATH);
        if(live&&n===generation)setLoaded(raw!==null&&briefProblem(raw)?{state:'error'}:{state:'ready',raw});
      }catch{if(live&&n===generation)setLoaded({state:'error'});}
    };
    const stop=db.onChange(e=>{if(e.resync||Object.hasOwn(e.changes,STUDIO_BRIEF_PATH))void read();});
    void read();
    return()=>{live=false;stop();};
  },[refresh]);
  const stale=editing!==null&&(loaded.state!=='ready'||revision(loaded.raw)!==revision(editing.base));
  const start=()=>{
    if(loaded.state!=='ready'||readOnly)return;
    setMessage('');
    setEditing({base:loaded.raw,draft:loaded.raw===null?emptyBrief():{...(loaded.raw as unknown as StudioBrief)}});
  };
  const save=async()=>{
    const host=maybeSession();
    if(!editing||stale||locked.current||!host?.canEdit||host.viewer.role!=='owner'||useWorking.getState().sync!=='live'||useWorking.getState().readOnlyReason!==null||useWorking.getState().activity==='working')return;
    locked.current=true;setBusy(true);setMessage('');
    try{
      await host.db.write([briefWrite(editing.base,editing.draft)]);
      setEditing(null);setMessage(w.briefSaved);
    }catch(e){
      setMessage((e as {code?:unknown})?.code==='conflict'?w.briefConflict:w.saveFailed);
    }finally{setBusy(false);locked.current=false;setRefresh(n=>n+1);}
  };
  return <div className="flex flex-col gap-3">
    <div className="flex flex-wrap justify-end gap-2"><ChromeButton disabled={busy} onClick={()=>setRefresh(n=>n+1)}>{w.refresh}</ChromeButton>{!editing&&loaded.state==='ready'&&<ChromeButton disabled={readOnly||active} onClick={start}>{w.editBrief}</ChromeButton>}</div>
    {editing?<><p className="text-[11px] text-chrome-muted">{w.editHint}</p>{BRIEF_FIELDS.map(field=><label key={field} className="flex flex-col gap-1 text-[11px] text-chrome-muted">{w.fields[field]}<textarea rows={3} maxLength={4000} disabled={busy} value={editing.draft[field]} onChange={e=>{const val=e.currentTarget.value;setEditing(old=>old?{...old,draft:{...old.draft,[field]:val}}:old);}} className="resize-y rounded border border-chrome-line bg-chrome p-2 text-[12px] text-chrome-fg"/></label>)}
      {stale&&<p role="alert" className="text-[12px]">{w.briefConflict}</p>}
      <div className="flex gap-2"><ChromeButton disabled={busy||stale||readOnly||active} onClick={()=>void save()}>{busy?w.busy:w.saveBrief}</ChromeButton><ChromeButton disabled={busy} onClick={()=>{setEditing(null);setMessage('');setRefresh(n=>n+1);}}>{w.discardBrief}</ChromeButton></div></>:loaded.state==='ready'&&loaded.raw!==null?<dl className="flex flex-col gap-3">{BRIEF_FIELDS.map(field=><div key={field}><dt className="text-[11px] text-chrome-muted">{w.fields[field]}</dt><dd className="m-0 whitespace-pre-wrap break-words text-[12px]">{String(loaded.raw![field]||'—')}</dd></div>)}</dl>:<p role="status" className="text-[12px] text-chrome-muted">{loaded.state==='loading'?w.briefLoading:loaded.state==='ready'?w.briefEmpty:w.briefError}</p>}
    {message&&<p role="status" className="text-[12px]">{message}</p>}
  </div>;
}

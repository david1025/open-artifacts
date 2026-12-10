import { useMemo,useState,type ReactElement } from 'react';
import { useFilm,selectParts,selectSceneReports } from '../stores/film.ts';
import { usePlayback } from '../stores/playback.ts';
import { useStill,useCardRevision } from '../timeline/use-still.ts';
import { studioWords } from './words.ts';
import { BOARD_PAGE_SIZE,boardPage,storyboardRows,type BoardRow } from './storyboard.ts';

function Still({row,revision}:{row:BoardRow;revision:string|undefined}){
  const w=studioWords();
  const url=useStill(row.sample,160,revision);
  return url?<img src={url} alt="" className="h-full w-full object-contain" draggable={false}/>:<span className="text-[11px] text-chrome-muted">{w.boardNoPreview}</span>;
}
function BoardCard({row,before,selected,active,disabled,onPick}:{row:BoardRow;before:string|null;selected:boolean;active:boolean;disabled:boolean;onPick:(index:number)=>void}){
  const w=studioWords();
  const state=useFilm(s=>selectSceneReports(s)?.find(r=>r.id===row.key)?.state??null);
  const revision=useCardRevision({key:row.key,before,start:row.start,dur:row.duration});
  const filmRevision=useFilm(s=>s.revision);
  const width=useFilm(s=>s.meta?.width??1920),height=useFilm(s=>s.meta?.height??1080);
  const desc=useFilm(s=>s.scenes?.scenes.find(x=>x.id===row.key)?.desc);
  return <button type="button" disabled={disabled} aria-pressed={selected} data-storyboard-scene={row.key??undefined} data-storyboard-active={active||undefined}
    onClick={()=>onPick(row.index)} className={'min-w-0 overflow-hidden rounded-md border text-left '+(selected?'border-chrome-accent bg-chrome-hover':'border-chrome-line hover:bg-chrome-hover')}>
    <div className="flex max-h-40 items-center justify-center overflow-hidden bg-chrome-hover" style={{aspectRatio:width+'/'+height}}>
      {state==='todo'||state==='failed'?<span className="text-[11px] text-chrome-muted">{state==='todo'?w.boardTodo:w.boardFailed}</span>:<Still key={filmRevision+':'+row.sample} row={row} revision={revision}/>}
    </div>
    <div className="flex flex-col gap-1 p-2">
      <div className="flex items-center gap-1 text-[10px] text-chrome-muted"><span>{String(row.index+1).padStart(2,'0')}</span><span className="flex-1 tabular-nums">{row.start.toFixed(1)}s · {row.duration.toFixed(1)}s</span>{active&&<span className="font-medium">{w.boardActive}</span>}</div>
      <span className="break-words text-[12px] font-medium">{row.label}</span>
      {desc&&<span className="line-clamp-2 break-words text-[11px] text-chrome-muted">{desc}</span>}
      <span className="break-all text-[10px] text-chrome-muted">{row.target??w.boardPreviewOnly}</span>
      {row.assetMentions.length>0&&<span className="break-words text-[10px] text-chrome-muted">{w.boardMentions}: {row.assetMentions.slice(0,3).join(', ')}{row.assetMentions.length>3?' +'+(row.assetMentions.length-3):''}</span>}
    </div>
  </button>;
}
export function Storyboard({selected,disabled,onPick}:{selected:string|null;disabled:boolean;onPick:(index:number)=>void}):ReactElement{
  const w=studioWords();
  const parts=useFilm(selectParts),film=useFilm(s=>s.film);
  const active=usePlayback(s=>useFilm.getState().clock?.partAtPlay(s.time)??-1);
  const [query,setQuery]=useState(''),[page,setPage]=useState(0);
  const rows=useMemo(()=>storyboardRows(parts,film),[parts,film]);
  const result=boardPage(rows,query,page);
  const showActive=()=>{
    const index=rows.findIndex(r=>r.index===active);
    if(index<0)return;
    setQuery('');setPage(Math.floor(index/BOARD_PAGE_SIZE));
  };
  return <div className="flex flex-col gap-2" data-motion-storyboard="">
    <div className="flex items-center justify-between gap-2"><span className="text-[12px] font-medium">{w.boardTitle} · {rows.length}</span><button type="button" disabled={active<0} onClick={showActive} className="rounded border border-chrome-line px-2 py-1 text-[11px]">{w.boardLocate}</button></div>
    <p className="text-[11px] text-chrome-muted">{w.boardHint}</p>
    <input aria-label={w.boardSearch} placeholder={w.boardSearch} value={query} maxLength={120} onChange={e=>{setQuery(e.currentTarget.value);setPage(0);}} className="w-full rounded border border-chrome-line bg-chrome p-2 text-[12px]"/>
    {result.rows.length===0?<p className="text-[12px] text-chrome-muted">{rows.length===0?w.noScenes:w.boardEmpty}</p>:<div className="grid grid-cols-2 gap-2">{result.rows.map(row=><BoardCard key={row.index+':'+(row.key??'')} row={row} before={parts[row.index-1]?.key??null} active={row.index===active} selected={row.target!==null&&row.target===selected} disabled={disabled} onPick={onPick}/>)}</div>}
    {result.count>1&&<div className="flex items-center justify-between gap-2 text-[11px]"><button type="button" disabled={result.page===0} onClick={()=>setPage(result.page-1)} className="rounded border border-chrome-line px-2 py-1">{w.boardPrev}</button><span>{result.page+1} / {result.count} · {result.total}</span><button type="button" disabled={result.page+1>=result.count} onClick={()=>setPage(result.page+1)} className="rounded border border-chrome-line px-2 py-1">{w.boardNext}</button></div>}
  </div>;
}

import {useMemo,type ReactElement} from 'react';
import {isFilmName,type FilmAsset} from '@openartifactsai/motion-core';
import {useFilm,selectParts} from '../stores/film.ts';
import {assetSceneMentions,storyboardRows,type RelationAsset} from './storyboard.ts';
import {studioWords} from './words.ts';

export function RelationsView({scene,asset,disabled,onScene,onAsset,onPreview,onBrief,onAssets,onProduction}:{scene:string|null;asset:RelationAsset|null;disabled:boolean;onScene:(id:string|null)=>void;onAsset:(asset:FilmAsset|null)=>void;onPreview:(index:number)=>void;onBrief:()=>void;onAssets:()=>void;onProduction:()=>void}):ReactElement{
  const w=studioWords();
  const film=useFilm(s=>s.film),parts=useFilm(selectParts);
  const stage=useFilm(s=>s.stage);
  const rows=useMemo(()=>storyboardRows(parts,film),[parts,film]);
  const selectable=rows.filter(r=>r.target!==null);
  const assets=film?.assets??[];
  const chosen=selectable.find(r=>r.target===scene);
  const current=assets.find(a=>a.name===asset?.name&&a.ref===asset.ref&&a.mime===asset.mime);
  const linked=current?assetSceneMentions(rows,current.name):[];
  return <div className="flex flex-col gap-3" data-motion-relations="">
    <p className="text-[11px] text-chrome-muted">{w.relationHint}</p>
    <div className="rounded border border-chrome-line p-2">
      <div className="text-[11px] font-medium">{w.relationContext}</div>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" disabled={disabled} onClick={onBrief} className="rounded border border-chrome-line px-2 py-1 text-[12px]">{w.brief}</button>
        <button type="button" disabled={disabled} onClick={onAssets} className="rounded border border-chrome-line px-2 py-1 text-[12px]">{w.assets} · {assets.length}</button>
        <button type="button" disabled={disabled} onClick={onProduction} className="rounded border border-chrome-line px-2 py-1 text-[12px]">{w.production}</button>
      </div>
    </div>
    <span aria-hidden="true" className="self-center text-chrome-muted">↓</span>
    <div className="rounded border border-chrome-line p-2 flex flex-col gap-2">
      <label className="flex flex-col gap-1 text-[11px] text-chrome-muted">{w.relationAsset}
        <select aria-label={w.relationAsset} disabled={disabled} value={current?.name??''} onChange={e=>onAsset(assets.find(a=>a.name===e.currentTarget.value)??null)} className="w-full rounded border border-chrome-line bg-chrome p-2 text-[12px] text-chrome-fg">
          <option value="">{w.relationPickAsset}</option>{assets.filter(a=>isFilmName(a.name)).map(a=><option key={a.name} value={a.name}>{a.name} · {a.mime}</option>)}
        </select>
      </label>
      {asset&&!current&&<p role="status" className="text-[11px] text-chrome-muted">{w.relationChanged}</p>}
      {current&&<div className="flex flex-col gap-1 text-[11px] text-chrome-muted">
        <span>{w.relationMentionCount}: {linked.length}</span>
        {linked.length===0?<span>{w.relationNoMentions}</span>:linked.slice(0,8).map(r=><button key={r.index} type="button" disabled={disabled||stage!=='ready'} onClick={()=>onPreview(r.index)} className="rounded border border-chrome-line p-1 text-left break-words">{r.label} · {r.start.toFixed(1)}s</button>)}
        {linked.length>8&&<span>+{linked.length-8}</span>}
      </div>}
    </div>
    <span aria-hidden="true" className="self-center text-chrome-muted">↓</span>
    <div className="rounded border border-chrome-line p-2 flex flex-col gap-2">
      <label className="flex flex-col gap-1 text-[11px] text-chrome-muted">{w.relationScene}
        <select aria-label={w.relationScene} disabled={disabled} value={chosen?.target??''} onChange={e=>onScene(e.currentTarget.value||null)} className="w-full rounded border border-chrome-line bg-chrome p-2 text-[12px] text-chrome-fg">
          <option value="">{w.relationPickScene}</option>{selectable.map(r=><option key={r.target!} value={r.target!}>{r.label} · {r.start.toFixed(1)}s · {r.target}</option>)}
        </select>
      </label>
      {scene&&!chosen&&<p role="status" className="text-[11px] text-chrome-muted">{w.stale}</p>}
      {chosen&&<><button type="button" disabled={disabled||stage!=='ready'} onClick={()=>onPreview(chosen.index)} className="rounded border border-chrome-line px-2 py-1 text-[12px]">{w.relationPreview} · {chosen.duration.toFixed(1)}s</button><span className="break-words text-[11px] text-chrome-muted">{w.boardMentions}: {chosen.assetMentions.length?chosen.assetMentions.join(', '):w.relationNoMentions}</span></>}
    </div>
    <span aria-hidden="true" className="self-center text-chrome-muted">↓</span>
    <div className="rounded border border-chrome-line p-2 text-[12px]"><div className="font-medium">{w.relationFilm}</div><div className="mt-1 text-[11px] text-chrome-muted">{rows.length} {w.scenes} · {rows.reduce((sum,r)=>Math.max(sum,r.start+r.duration),0).toFixed(1)}s · {stage==='ready'?w.relationPlayable:w.relationNotReady}</div><p className="mt-1 text-[11px] text-chrome-muted">{w.relationExportHint}</p></div>
  </div>;
}

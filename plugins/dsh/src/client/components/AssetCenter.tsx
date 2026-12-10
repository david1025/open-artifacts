import { useCallback, useEffect, useRef, useState } from 'react';
import { ASSET_ACCEPT, ASSET_PATHS, MAX_ASSET_BYTES, MAX_ASSET_DESCRIPTION_CHARS, type AssetKind, type StudioAsset } from '../../shared/assets.ts';
import { httpApi, routeUrl } from '../api.ts';
import type { DshKey, DshTranslate } from '../words.ts';

type Filter = 'all' | AssetKind | 'recent' | 'archived';
const filters: Filter[] = ['all','image','video','audio','font','recent','archived'];
const assetUrl = (id: string, download = false) => routeUrl(ASSET_PATHS.content, { id, ...(download ? { download: '1' } : {}) });
async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof body.error === 'string' ? body.error : 'HTTP ' + res.status);
  return body as T;
}

function AssetPreview({ asset, t }: { asset: StudioAsset; t: DshTranslate }) {
  if (asset.archived) return <div className="om-asset-placeholder">{t('assets.archived')}</div>;
  const src = assetUrl(asset.id);
  if (asset.kind === 'image') return <img src={src} alt={asset.name} loading="lazy" />;
  if (asset.kind === 'video') return <video controls preload="none" src={src} aria-label={asset.name} />;
  if (asset.kind === 'audio') return <audio controls preload="none" src={src} aria-label={asset.name} />;
  return <div className="om-asset-placeholder"><strong>Aa</strong><small>{asset.mime}</small></div>;
}
export function AssetCenter({ t, onCreate }: { t: DshTranslate; onCreate?: (id: string) => void }) {
  const [rows, setRows] = useState<StudioAsset[]>([]);
  const [projects,setProjects] = useState<{id:string;title:string}[]>([]);
  const [project,setProject] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [copied,setCopied] = useState('');
  const [drag,setDrag] = useState(false);
  const [descriptions,setDescriptions] = useState<Record<string,string>>({});
  const input = useRef<HTMLInputElement>(null);
  const seq = useRef(0);
  const load = useCallback(async () => {
    const n = ++seq.current;
    setLoading(true); setError('');
    try {
      const result = await request<{assets:StudioAsset[]}>(routeUrl(ASSET_PATHS.list), {cache:'no-store'});
      const archived = await request<{assets:StudioAsset[]}>(routeUrl(ASSET_PATHS.list,{archived:'1'}), {cache:'no-store'});
      if (n === seq.current) setRows([...result.assets,...archived.assets]);
    } catch(e) {
      if (n === seq.current) setError((e as Error).message);
    } finally { if (n === seq.current) setLoading(false); }
  }, []);
  useEffect(() => { void load(); return () => { seq.current++; }; }, [load]);
  useEffect(() => {
    let active=true;
    void httpApi.list().then(result => { if(active) setProjects(result.artifacts.filter(a=>a.type==='motion').map(a=>({id:'open-artifacts://artifact/'+a.id,title:a.title||a.id}))); }).catch(()=>{});
    return ()=>{active=false;};
  },[]);
  const upload = async (files: FileList | readonly File[]) => {
    if (busy) return;
    setBusy(true);setError('');
    const errors:string[]=[];
    const uploaded:StudioAsset[]=[];
    for (const file of Array.from(files)) {
      try {
        if (file.size > MAX_ASSET_BYTES) throw new Error(t('assets.limit'));
        const asset=await request<StudioAsset>(routeUrl(ASSET_PATHS.upload,{name:file.name}),{method:'POST',headers:{'content-type':'application/octet-stream'},body:file});
        uploaded.push(asset);
      } catch(e) { errors.push(file.name+': '+(e as Error).message); }
    }
    setFilter('all');setProject('');setQuery('');
    await load();
    if(uploaded.length) setDescriptions(current=>({...current,...Object.fromEntries(uploaded.map(a=>[a.id,a.description||'']))}));
    if(errors.length) setError(errors.join('; '));
    setBusy(false);
  };
  const saveDescription = async (asset:StudioAsset) => {
    if(busy) return;
    setBusy(true);setError('');
    try {
      const updated=await request<StudioAsset>(routeUrl(ASSET_PATHS.describe),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:asset.id,description:descriptions[asset.id]??asset.description??''})});
      setRows(current=>current.map(a=>a.id===updated.id?updated:a));
      setDescriptions(current=>{const next={...current};delete next[asset.id];return next;});
    } catch(e) { setError((e as Error).message); }
    finally {setBusy(false);}
  };
  const cancelDescription = (id:string) => setDescriptions(current=>{const next={...current};delete next[id];return next;});
  const editDescription = (asset:StudioAsset) => setDescriptions(current=>({...current,[asset.id]:asset.description||''}));
  const archive = async (a:StudioAsset) => {
    if(busy) return;
    setBusy(true);setError('');
    try {
      await request(routeUrl(ASSET_PATHS.archive),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:a.id,archived:!a.archived})});
      await load();
    } catch(e) { setError((e as Error).message); }
    finally {setBusy(false);}
  };
  const copy = async (id:string) => {
    try { await navigator.clipboard.writeText(id);setCopied(id); }
    catch(e) {setError((e as Error).message);}
  };
  const q=query.trim().toLowerCase();
  const visible=rows.filter(a=>a.archived===(filter==='archived') && (filter==='all'||filter==='archived'||(filter==='recent'?!!a.lastUsedAt:a.kind===filter)) && (!project||a.projects.includes(project)) && (!q||(a.name+' '+a.id+' '+a.mime+' '+a.description+' '+a.aiAnalysis+' '+a.aiSuggestedUses).toLowerCase().includes(q))).sort((a,b)=>filter==='recent'?(b.lastUsedAt||'').localeCompare(a.lastUsedAt||''):b.createdAt.localeCompare(a.createdAt));
  return <section className="om-assets" data-testid="motion-assets">
    <div className="om-assets-head"><div><h2>{t('assets.title')}</h2><p>{t('assets.subtitle')}</p></div><button className="om-asset-button" onClick={()=>void load()} disabled={busy||loading}>{t('assets.refresh')}</button></div>
    <div className="om-asset-drop" data-drag={drag} onDragOver={e=>{e.preventDefault();setDrag(true);}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);void upload(e.dataTransfer.files);}}>
      <button className="om-asset-button om-asset-primary" disabled={busy} onClick={()=>input.current?.click()}>{busy?t('assets.loading'):'＋ '+t('assets.upload')}</button>
      <div>{t('assets.drop')}</div><small>{t('assets.uploadHint')}</small><small>{t('assets.limit')}</small>
      <input ref={input} type="file" multiple accept={ASSET_ACCEPT} hidden onChange={e=>{const files=Array.from(e.currentTarget.files||[]);e.currentTarget.value='';void upload(files);}} />
    </div>
    <div className="om-asset-tools"><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={t('assets.search')} aria-label={t('assets.search')} /><select value={project} onChange={e=>setProject(e.target.value)} aria-label={t('assets.project')}><option value="">{t('assets.allProjects')}</option>{projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></div>
    <div className="om-asset-filters">{filters.map(k=><button key={k} className="om-asset-button" data-active={filter===k} onClick={()=>setFilter(k)}>{t(('assets.'+k) as DshKey)}</button>)}</div>
    {error && <div role="alert" className="om-asset-error">{t('assets.error',{message:error})}</div>}
    {loading ? <p role="status">{t('assets.loading')}</p> : visible.length===0 ? <p className="om-asset-empty">{t('assets.empty')}</p> : <div className="om-asset-grid">
      {visible.map(a=><article key={a.id} className="om-asset-card">
        <div className="om-asset-preview"><AssetPreview asset={a} t={t}/></div>
        <div className="om-asset-info">
          <strong title={a.name}>{a.name}</strong>
          <small>{t(('assets.'+a.kind) as DshKey)} · {(a.bytes/1_000_000).toFixed(2)} MB</small>
          <small>{t('assets.projects',{count:String(a.projects.length)})}</small>
        </div>
        <div className="om-asset-description">
          <strong>{t('assets.description')}</strong>
          {Object.hasOwn(descriptions,a.id) ? <>
            <textarea aria-label={t('assets.description')} maxLength={MAX_ASSET_DESCRIPTION_CHARS} value={descriptions[a.id]??''} onChange={e=>setDescriptions(current=>({...current,[a.id]:e.target.value}))} placeholder={t('assets.descriptionHint')} />
            <small>{(descriptions[a.id]??'').length}/{MAX_ASSET_DESCRIPTION_CHARS}</small>
            <div className="om-asset-actions">
              <button className="om-asset-button om-asset-primary" disabled={busy} onClick={()=>void saveDescription(a)}>{t('assets.saveDescription')}</button>
              <button className="om-asset-button" disabled={busy} onClick={()=>cancelDescription(a.id)}>{t('assets.cancel')}</button>
            </div>
          </> : <>
            <p>{a.description||t('assets.noDescription')}</p>
            {!a.archived && <button className="om-asset-button" disabled={busy} onClick={()=>editDescription(a)}>{t('assets.editDescription')}</button>}
          </>}
        </div>
        {a.aiAnalysis ? <details className="om-asset-analysis">
          <summary>{t('assets.aiAnalysis')}</summary>
          <p>{a.aiAnalysis}</p>
          {a.aiSuggestedUses ? <><strong>{t('assets.suggestedUses')}</strong><p>{a.aiSuggestedUses}</p></> : null}
          {a.analyzedAt ? <small>{a.analyzedAt}</small> : null}
        </details> : <div className="om-asset-analysis-pending">{t('assets.aiPending')}</div>}
        <div className="om-asset-actions">
          {!a.archived && onCreate && <button className="om-asset-button om-asset-primary" onClick={()=>onCreate(a.id)}>{t('assets.use')}</button>}
          {!a.archived && <><a className="om-asset-button" href={assetUrl(a.id,true)} download={a.name}>{t('assets.download')}</a><button className="om-asset-button" onClick={()=>void copy(a.id)}>{copied===a.id?t('assets.copied'):t('assets.copy')}</button></>}
          <button className="om-asset-button" disabled={busy} onClick={()=>void archive(a)}>{t(a.archived?'assets.restore':'assets.archive')}</button>
        </div>
      </article>)}
    </div>}
  </section>;
}
export const ASSET_CSS = `
.om-assets{padding:8px 0 24px;color:var(--oa-page-text-primary)}
.om-assets-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px}
.om-assets h2{font-size:20px;margin:0 0 4px;font-weight:600}.om-assets p,.om-assets small{color:var(--oa-page-text-secondary)}
.om-assets-head p{margin:0;font-size:13px}.om-assets small{font-size:12px}
.om-asset-button{display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--oa-page-border);border-radius:7px;padding:6px 10px;font:inherit;font-size:12px;color:inherit;background:transparent;cursor:pointer;text-decoration:none;white-space:nowrap}
.om-asset-button:hover,.om-asset-button[data-active=true]{background:var(--oa-page-hover-bg)}.om-asset-button[data-active=true]{border-color:var(--oa-page-accent);color:var(--oa-page-accent)}
.om-asset-button:disabled{opacity:.5;cursor:not-allowed}.om-asset-primary{background:var(--oa-page-accent);color:#fff;border-color:transparent}.om-asset-primary:hover{opacity:.85;background:var(--oa-page-accent)}
.om-asset-drop{display:flex;flex-direction:column;align-items:center;gap:8px;padding:22px 12px;border:1px dashed var(--oa-page-border-strong);border-radius:12px;text-align:center;margin-bottom:16px}
.om-asset-drop[data-drag=true]{border-color:var(--oa-page-accent);background:var(--oa-page-hover-bg)}
.om-asset-tools,.om-asset-filters,.om-asset-actions{display:flex;flex-wrap:wrap;gap:7px;margin-bottom:12px}
.om-asset-tools input,.om-asset-tools select{min-width:120px;flex:1;background:var(--oa-page-bg);color:inherit;border:1px solid var(--oa-page-border);border-radius:7px;padding:8px;font:inherit}
.om-asset-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,210px),1fr));gap:12px}
.om-asset-card{border:1px solid var(--oa-page-border);border-radius:11px;overflow:hidden;min-width:0}
.om-asset-preview{aspect-ratio:16/9;display:flex;align-items:center;justify-content:center;background:var(--oa-page-hover-bg);overflow:hidden}
.om-asset-preview img,.om-asset-preview video{width:100%;height:100%;object-fit:contain}.om-asset-preview audio{width:95%}
.om-asset-placeholder{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px}.om-asset-placeholder strong{font-size:36px}
.om-asset-info{display:flex;flex-direction:column;gap:4px;padding:10px}.om-asset-info strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px}
.om-asset-description{padding:0 10px 10px;display:flex;flex-direction:column;gap:6px;font-size:12px}.om-asset-description p,.om-asset-analysis p{white-space:pre-wrap;overflow-wrap:anywhere;margin:0}
.om-asset-description textarea{width:100%;min-height:76px;resize:vertical;box-sizing:border-box;background:var(--oa-page-bg);color:inherit;border:1px solid var(--oa-page-border);border-radius:7px;padding:8px;font:inherit}
.om-asset-analysis{padding:0 10px 10px;font-size:12px}.om-asset-analysis summary{cursor:pointer;color:var(--oa-page-accent);margin-bottom:6px}.om-asset-analysis strong{display:block;margin-top:8px}.om-asset-analysis-pending{padding:0 10px 10px;color:var(--oa-page-text-secondary);font-size:11px}
.om-asset-actions{padding:0 10px 10px;margin:0}.om-asset-empty{padding:32px 0;text-align:center}.om-asset-error{white-space:pre-wrap;overflow-wrap:anywhere;color:var(--oa-page-danger);margin:12px 0;font-size:13px}
`;

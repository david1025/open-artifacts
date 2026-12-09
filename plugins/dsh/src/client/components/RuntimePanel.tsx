import { useState } from 'react';
import { CAPABILITY_KEYS, RUNTIME_PATH, type RuntimeCapabilities } from '../../shared/agent-bridge.ts';
import type { DshTranslate } from '../words.ts';
import { routeUrl } from '../api.ts';

export function RuntimePanel({t}:{t:DshTranslate}) {
  const [result,setResult]=useState<RuntimeCapabilities|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  const check=async()=>{
    setBusy(true);setError(false);
    try {
      const response=await fetch(routeUrl(RUNTIME_PATH),{cache:'no-store'});
      if(!response.ok) throw new Error('HTTP '+response.status);
      const body=await response.json() as RuntimeCapabilities;
      if(!body.capabilities || !CAPABILITY_KEYS.every(key=>['detected','not-detected','built-in'].includes(body.capabilities[key]))) throw new Error('Invalid capability response');
      setResult(body);
    } catch {setError(true);setResult(null);}
    finally {setBusy(false);}
  };
  return <section data-testid="motion-runtime" style={{border:'1px solid var(--oa-page-border)',borderRadius:10,padding:14,marginBottom:18}}>
    <h2 style={{fontSize:15,margin:'0 0 6px'}}>{t('runtime.title')}</h2>
    <p style={{fontSize:12,margin:'0 0 10px',color:'var(--oa-page-text-secondary)'}}>{t('runtime.description')}</p>
    <button className="om-asset-button" disabled={busy} onClick={()=>void check()}>{t(busy?'runtime.loading':'runtime.check')}</button>
    {error&&<p role="alert">{t('runtime.error')}</p>}
    {result&&<dl style={{fontSize:12,margin:'12px 0 0',display:'grid',gridTemplateColumns:'1fr auto',gap:'8px 12px'}}>
      {CAPABILITY_KEYS.map(key=><RuntimeRow key={key} label={t(`runtime.${key}`)} state={t(`runtime.${result.capabilities[key]}`)}/>)}
    </dl>}
  </section>;
}
function RuntimeRow({label,state}:{label:string;state:string}) {
  return <><dt>{label}</dt><dd style={{margin:0,color:'var(--oa-page-text-secondary)'}}>{state}</dd></>;
}

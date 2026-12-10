import { useState } from 'react';
import { MOTION_STARTERS, starterPrompt, type MotionStarterId } from '../page-host.ts';
import type { DshTranslate } from '../words.ts';

export function MotionStarter({t,onCreate}:{t:DshTranslate;onCreate:(prompt:string)=>void}){
  const [id,setId]=useState<MotionStarterId>('tech');
  return <section className="oa-motion-quick" aria-label={t('starter.title')} data-testid="motion-starter">
    <h2>{t('starter.title')}</h2><p>{t('starter.hint')}</p>
    <div className="oa-motion-quick-grid" role="group" aria-label={t('starter.title')}>
      {MOTION_STARTERS.map(key=><button type="button" key={key} aria-pressed={id===key} onClick={()=>setId(key)}>
        <strong>{t(`starter.${key}.title`)}</strong><span>{t(`starter.${key}.desc`)}</span>
      </button>)}
    </div>
    <button type="button" className="oa-btn" data-primary="true" onClick={()=>onCreate(starterPrompt(id,t))}>{t('starter.create')}</button>
  </section>;
}
export const STARTER_CSS=`
.oa-motion-quick{display:flex;flex-direction:column;gap:8px;margin:0 0 16px;padding:14px;border:1px solid var(--dsw-alias-border-l1);border-radius:12px}
.oa-motion-quick h2,.oa-motion-quick p{margin:0}.oa-motion-quick h2{font-size:14px;font-weight:600}.oa-motion-quick p{font-size:12px;color:var(--dsw-alias-label-secondary)}
.oa-motion-quick-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,160px),1fr));gap:8px}
.oa-motion-quick-grid button{min-width:0;display:flex;flex-direction:column;gap:4px;text-align:left;padding:10px;color:inherit;font:inherit;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:transparent;cursor:pointer}
.oa-motion-quick-grid button[aria-pressed=true]{border-color:var(--dsw-alias-state-business-primary);background:var(--dsw-alias-interactive-bg-hover)}
.oa-motion-quick-grid strong{font-size:13px}.oa-motion-quick-grid span{font-size:11px;color:var(--dsw-alias-label-secondary)}
.oa-motion-quick>button{align-self:flex-start}
`;

import { Clapperboard } from 'lucide-react';
import { ToolButton } from '@openartifactsai/editor-kit/react';
import { registerPanel,togglePanel } from '../panels/registry.ts';
import { registerToolbarItem } from '../transport/slots.ts';
import { usePopupSide } from '../transport/placement.ts';
import { useUi } from '../stores/ui.ts';
import { maybeSession } from '../host/session.ts';
import { StudioPanel } from './StudioPanel.tsx';
import { studioWords } from './words.ts';
const ID='studio-assistant';
function StudioButton(){
  const open=useUi(s=>s.panel===ID);
  const w=studioWords();
  return <ToolButton label={w.title} size="lg" tipSide={usePopupSide()} icon={<Clapperboard/>} pressed={open} onClick={()=>togglePanel(ID)} data-motion-studio-button=""/>;
}
export function installStudio():()=>void{
  const host=maybeSession();
  // Full editor only. Never show project context in inline or guest viewers.
  if(!host||host.inline||!host.canEdit||host.viewer.role!=='owner')return ()=>{};
  const stops=[
    registerPanel({id:ID,label:studioWords().title,order:5,width:480,fromMenu:true,render:()=><StudioPanel/>}),
    registerToolbarItem({id:ID,side:'last',order:5,render:()=><StudioButton/>}),
  ];
  return()=>{for(const stop of stops.reverse())stop();};
}

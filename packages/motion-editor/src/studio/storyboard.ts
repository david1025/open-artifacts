import { isSceneId, isFilmName, sceneModuleName, type ClockPart, type Film } from '@openartifactsai/motion-core';

export const BOARD_PAGE_SIZE=8;
export type BoardPart=Pick<ClockPart,'key'|'label'|'playStart'|'playDur'|'piece'>;
export interface BoardRow {
  index:number;
  key:string|null;
  label:string;
  start:number;
  duration:number;
  sample:number;
  target:string|null;
  assetMentions:string[];
}
type BoardFilm=Pick<Film,'modules'|'assets'>;
/** A quoted name in this scene's own source is only a candidate reference.
 * No code execution, traversal of shared dependencies or inference of actual use.
 */
export function sceneAssetMentions(source:string, names:ReadonlySet<string>):string[]{
  const found=new Set<string>();
  const literals=source.matchAll(/(['"])([A-Za-z0-9][A-Za-z0-9_.-]{0,63})\1/g);
  for(const match of literals){const name=match[2];if(name!==undefined&&names.has(name))found.add(name);}
  return [...found].sort();
}
/** Never target split fragments, chapters or ambiguous repeated IDs. */
export function sceneTarget(parts:readonly BoardPart[],index:number):string|null{
  const part=parts[index];
  if(!part||part.piece||!isSceneId(part.key))return null;
  return parts.filter(p=>p.key===part.key).length===1?part.key:null;
}
export function storyboardRows(parts:readonly BoardPart[],film:BoardFilm|null):BoardRow[]{
  const names=new Set(film?.assets.map(a=>a.name)??[]);
  const modules=new Map(film?.modules.map(m=>[m.name,m.text])??[]);
  return parts.flatMap((part,index)=>{
    const start=part.playStart,duration=part.playDur;
    if(!Number.isFinite(start)||start<0||!Number.isFinite(duration)||duration<=0||!Number.isFinite(start+duration))return [];
    const key=isSceneId(part.key)?part.key:null;
    // A split's key may not be its original scene ID; do not guess the source.
    const source=key&&!part.piece?modules.get(sceneModuleName(key)):undefined;
    return [{index,key,label:part.label,start,duration,sample:start+duration/2,target:sceneTarget(parts,index),assetMentions:source===undefined?[]:sceneAssetMentions(source,names)}];
  });
}
export function boardPage(rows:readonly BoardRow[],query:string,page:number){
  const q=query.trim().toLocaleLowerCase();
  const filtered=q?rows.filter(r=>[r.label,r.key??'',...r.assetMentions].some(s=>s.toLocaleLowerCase().includes(q))):rows;
  const count=Math.max(1,Math.ceil(filtered.length/BOARD_PAGE_SIZE));
  const current=Math.max(0,Math.min(count-1,Number.isFinite(page)?Math.floor(page):0));
  return {page:current,count,total:filtered.length,rows:filtered.slice(current*BOARD_PAGE_SIZE,(current+1)*BOARD_PAGE_SIZE)};
}

export type RelationAsset=Pick<Film['assets'][number],'name'|'ref'|'mime'>;
/** The selection records the asset identity observed at selection time. A replacement
 * at the same name is stale until the user selects it again. */
export function relationTarget(parts:readonly BoardPart[],assets:readonly RelationAsset[],scene:string|null,asset:RelationAsset|null):{kind:'scene-asset';id:string;name:string}|null{
  if(!scene||!asset||!isFilmName(asset.name)||!parts.some((_,i)=>sceneTarget(parts,i)===scene))return null;
  const matches=assets.filter(a=>a.name===asset.name);
  if(matches.length!==1||matches[0]?.ref!==asset.ref||matches[0]?.mime!==asset.mime)return null;
  return {kind:'scene-asset',id:scene,name:asset.name};
}
export function assetSceneMentions(rows:readonly BoardRow[],name:string):BoardRow[]{
  return rows.filter(row=>row.assetMentions.includes(name));
}

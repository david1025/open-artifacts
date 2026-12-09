import { ASSET_FILE_EXTENSIONS, BLOB_URL_PATTERN, MAX_ASSETS, assetMimeOfFile, isFilmName, type AssetMime } from '@openartifactsai/motion-core';
import type { AssetRecord, DbWrite, JsonRecord } from '@openartifactsai/runtime';

export const STUDIO_ASSET_ACCEPT='.png,.jpg,.jpeg,.webp,.gif,.mp4,.webm,.mp3,.wav,.woff,.woff2,.ttf,.otf';
const MAX_BYTES=20_000_000;
export function studioAssetMime(file:{name:string;size:number},limit=MAX_BYTES):AssetMime{
  const mime=assetMimeOfFile(file.name);
  if(!mime||mime==='image/svg+xml'||mime==='application/pdf')throw new Error('Unsupported project asset type.');
  if(!Number.isFinite(file.size)||file.size<=0||file.size>Math.min(MAX_BYTES,limit))throw new Error('File is empty or exceeds the upload limit.');
  return mime;
}
/** Stable, content-addressed name, ASCII only. Preserve the original filename
 * in note (data); never use a user-provided filename as a path. */
export function assetImportWrite(file:{name:string;size:number},upload:AssetRecord,existing:ReadonlyMap<string,unknown>):{name:string;write:DbWrite|null}{
  const mime=studioAssetMime(file);
  const id=BLOB_URL_PATTERN.exec(upload.url)?.[1];
  if(!id||id!==upload.id||upload.sizeBytes!==file.size||upload.contentType!==mime)throw new Error('Upload receipt does not match the selected media.');
  const ref='_blob/'+id;
  for(const [path,value] of existing){
    if(!path.startsWith('assets/'))continue;
    const name=path.slice(7);
    const a=value as {ref?:unknown;mime?:unknown}|null;
    if(isFilmName(name)&&a?.mime===mime&&(a.ref===ref||a.ref==='/'+ref))return {name,write:null};
  }
  const count=[...existing.keys()].filter(path=>path.startsWith('assets/')).length;
  if(count>=MAX_ASSETS)throw new Error('Project asset limit reached.');
  const ext=file.name.match(ASSET_FILE_EXTENSIONS[mime])?.[0]?.toLowerCase();
  if(!ext)throw new Error('Unsupported filename extension.');
  // Full blob id avoids collisions for same-name but different content.
  const name='asset-'+id+ext;
  const path='assets/'+name;
  if(existing.has(path))throw new Error('Asset name already exists with different content.');
  const data:JsonRecord={ref,mime,note:Array.from(file.name).slice(0,200).join('')};
  return {name,write:{op:'set',path,data,ifMatch:null}};
}

/** Public metadata only. Disk paths and bytes never appear in the index response. */
export type AssetKind = 'image' | 'video' | 'audio' | 'font';
export interface StudioAsset {
  id: string;
  name: string;
  mime: string;
  kind: AssetKind;
  bytes: number;
  createdAt: string;
  lastUsedAt: string | null;
  projects: string[];
  archived: boolean;
}
export const ASSET_PATHS = {
  list: '/api/open-motion.assets',
  upload: '/api/open-motion.assets.upload',
  content: '/api/open-motion.assets.content',
  archive: '/api/open-motion.assets.archive',
} as const;
export const ASSET_ACCEPT = '.png,.jpg,.jpeg,.webp,.gif,.mp4,.webm,.wav,.mp3,.woff,.woff2,.ttf,.otf';
export const MAX_ASSET_BYTES = 20_000_000;

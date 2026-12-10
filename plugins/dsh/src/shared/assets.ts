/** Public metadata only. Disk paths and bytes never appear in the index response. */
export type AssetKind = 'image' | 'video' | 'audio' | 'font';
export type AssetInspection = 'visual' | 'video-contact-sheet' | 'audio-metadata' | 'font-metadata';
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
  /** User-authored explanation of what this file represents and how it may be used. */
  description: string;
  /** Agent-authored summary, written only after inspecting the actual media. */
  aiAnalysis: string;
  /** Agent-authored possible scene roles and treatments, not an instruction to use the asset. */
  aiSuggestedUses: string;
  aiInspection: AssetInspection | null;
  analyzedAt: string | null;
}
export const ASSET_PATHS = {
  list: '/api/open-motion.assets',
  upload: '/api/open-motion.assets.upload',
  content: '/api/open-motion.assets.content',
  describe: '/api/open-motion.assets.describe',
  archive: '/api/open-motion.assets.archive',
} as const;
export const ASSET_ACCEPT = '.png,.jpg,.jpeg,.webp,.gif,.mp4,.webm,.wav,.mp3,.woff,.woff2,.ttf,.otf';
export const MAX_ASSET_BYTES = 20_000_000;
export const MAX_ASSET_DESCRIPTION_CHARS = 1000;

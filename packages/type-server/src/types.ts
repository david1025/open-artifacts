/**
 * The artifact types this server knows. Each one names its index file (the
 * marker `detect` looks for), how to start an empty artifact, how to check a
 * project and how to validate the view context its editor publishes.
 */

import { MOTION_MARKER, checkMotion, motionHistoryIgnores, motionTypeWritesProblem, scaffoldMotion, validateMotionContext } from './motion.ts';

/** One finding of a project check. */
export interface CheckFinding {
  /** Path under `project/`. */
  file: string;
  level: 'error' | 'warning' | 'info';
  message: string;
  line?: number;
}

/**
 * What a check may know of the folder beyond the text files it is given
 * (the CLI and the server fill it from disk; every field is optional).
 */
export interface CheckContext {
  /** Whether an upload exists (`/_blob/<id>`, 32 hex). */
  blobExists?: (id: string) => boolean;
  /** Whether a file exists, by artifact-relative path (`project/ds/acme/fonts/a.woff2`). */
  fileExists?: (path: string) => boolean;
  /** Every file under `project/` (path under `project/` → bytes). */
  sizes?: ReadonlyMap<string, number>;
  /** Symbolic links under `project/` (paths under `project/`). */
  symlinks?: readonly string[];
  /** Bytes of the uploads (`_blobs/`). */
  blobBytes?: number;
  /** The text of an upload, or `null` when it is missing (db-backed types). */
  readBlob?: (id: string) => string | null;
  /** The size of an upload in bytes, or `undefined` when it is missing. */
  blobSize?: (id: string) => number | undefined;
  /** When a document (`datasets/sales`) was last written, epoch ms (db-backed types). */
  modifiedAt?: (path: string) => number | undefined;
  /** The connectors the owner set up (`connectors.json`'s server names); `null` when there is no readable file. */
  connectors?: ReadonlySet<string> | null;
}

/** A batch the type refuses before the store writes any of it. */
export interface WriteRefusal {
  code: string;
  message: string;
}

/** What the server needs to know about a type. */
export interface TypeDefinition {
  /** Type name, also the URL segment (`/design/<token>/`). */
  name: TypeName;
  /** Display name. */
  title: string;
  /** Index file under `project/` that marks a folder as this type. */
  marker: string;
  /**
   * Files of a new artifact whose marker is missing (paths under `project/`).
   * `dir` is that folder on disk; files already in it are not overwritten.
   */
  scaffold(title: string, dir: string): Record<string, string>;
  /** Checks every text file of `project/` (path under `project/` → content). */
  check(files: ReadonlyMap<string, string>, context?: CheckContext): CheckFinding[];
  /** Returns the validated view context, or `null` to discard it. */
  validateContext(value: unknown): unknown;
  /**
   * Folder (under the artifact root) that `marker`, `scaffold` paths and
   * `check` files are relative to. Default `project`.
   */
  contentDir?: string;
  /**
   * `db`: the type keeps a document store (`db/`, the `db` capability). `workbook`: an edit log the engine makes a
   * workbook of (`sheet/`, the `sheet` capability), with its own versions in place of the version history. `doc`: a
   * doc of tabs whose blocks and characters carry ids (`doc/`, the `doc` capability), with its own versions in place
   * of the version history.
   */
  store?: 'db' | 'workbook' | 'doc';
  /** The type keeps comment threads (`comments.json`, the `comments` capability). */
  comments?: boolean;
  /**
   * Documents the version history leaves out (path without `db/`): live
   * state that is no content, such as claims, a timer or per-person data.
   */
  historyIgnores?(path: string): boolean;
  /**
   * Refuses an agent's db batch the type's page would drop part of (checked
   * before the store writes anything). `read` gives a document's data now; `collection`, when the caller has it,
   * the data of every document a collection holds now.
   */
  writesProblem?(writes: readonly unknown[], read: (path: string) => unknown, collection?: (collection: string) => readonly unknown[]): WriteRefusal | null;
  /**
   * The store documents (path without `db/`) a commenter of a share link may write, given their id: their own
   * per-person data. A type without it lets a commenter write nothing to the store.
   */
  commenterWrites?(path: string, guestId: string): boolean;
}

export type TypeName = 'design' | 'design-system' | 'slides' | 'whiteboard' | 'data' | 'sheets' | 'docs' | 'motion';

// The legacy TypeName union is retained for shared protocol types while only Motion is registered.
const motionDefinition: TypeDefinition = {
    name: 'motion',
    title: 'Motion',
    contentDir: 'db',
    marker: MOTION_MARKER,
    scaffold: (title) => scaffoldMotion(title),
    check: (files, context = {}) => checkMotion(files, context),
    validateContext: (value) => validateMotionContext(value),
    store: 'db',
    comments: true,
    historyIgnores: motionHistoryIgnores,
    writesProblem: motionTypeWritesProblem,
};

// Keep the legacy indexed-access signature until its remaining callers are migrated.
// The actual registry is sparse; isTypeName and contentDirOf validate it at runtime.
const registeredTypes: Partial<Record<TypeName, TypeDefinition>> = { motion: motionDefinition };
export const TYPES = registeredTypes as Record<TypeName, TypeDefinition>;

/** Which documents the version history tracks, for a type that leaves some out (else undefined: all). */
export function historyTracksOf(type: TypeName): ((path: string) => boolean) | undefined {
  const ignores = TYPES[type]?.historyIgnores;
  return ignores ? (path) => !ignores(path) : undefined;
}

/** The folder (under the artifact root) a type's marker and files live in. */
export function contentDirOf(type: TypeName): string {
  const definition = TYPES[type];
  if (!definition) throw new Error(`Unsupported artifact type: ${type}. Open Motion only supports motion.`);
  return definition.contentDir ?? 'project';
}

/** True when the name is a known type. */
export function isTypeName(value: unknown): value is TypeName {
  return typeof value === 'string' && Object.hasOwn(TYPES, value);
}

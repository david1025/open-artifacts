# Open Motion Studio — DSH-first

V1 is a DeepSeek Harness plugin only, for programmatic motion graphics (product promos, explainers, data videos, real software demonstrations). It is not a short-drama studio or a generative-video model frontend. Keep Motion as the single timeline and rendering source of truth. Reuse the native DSH agent/session and existing Motion editor. The Keynote skill's design practices and sound components will be adapted to Motion; do not introduce a second rendering pipeline.

## Delivery order

1. Independent DSH package identity, `/open-motion motion` skill, isolated storage and CI installation archive. Keep internal protocol and runtime file names for compatibility. No npm publishing or automatic upstream update. Do not enable the original Open Artifacts plugin and Open Motion in the same DSH profile yet: the native Artifact tool names and wake protocol are still shared.
2. Real DSH installation and export acceptance: create a film, reopen, modify a scene, export and play a 1080p MP4 with audio on Windows/macOS. CI package smoke is not a real host installation.
3. Project assets: upload/list/search/recent, immutable references, project/global scopes, use real product images and font files; keep Motion's own asset references. Address quotas, permissions and file type limits.
4. Workbench: integrate existing player/editor with project asset panel and DSH conversation. Scene selection and durable project identity, autosave and safe scoped edits.
5. Keynote-inspired creative guidance, reusable text/chart/UI animations and sound; deterministic render(t); no wall-clock animation in exportable scenes. Validate design quality and actual frames.
6. Simple storyboard/creative board showing source references and scene thumbnails. Playback order remains in Motion, not canvas links. Full infinite canvas and multitrack NLE are deferred.
7. V1 acceptance: three actual videos (30-second promo, 60-second data explainer, 90-second software walkthrough), reopen/edit/export; horizontal and portrait layout, Chinese fonts/audio.

## Build and install preview

Use Node >=22.18. Run `npm ci`, `npm run build:dsh`, `npm run pack:dsh` (requires tar for archive verification). Motion CI uploads the verified .tgz as dsh-open-motion-preview; use DSH's local plugin package install entry, or `dsh plugin --profile web add /absolute/path/dsh-open-motion-0.26.2.tgz` in a web profile. No desktop CLI profile support is assumed. Minimum DSH engine remains >=0.2.0-0 until tested; compatibility with later versions is not guaranteed by this range alone. The preview package keeps upstream component version 0.26.2 until version policy is separated. The repo and Apache-2.0 attribution are retained.

Default runtime home: ~/.agents/open-motion. Default project workspace: <runtime home>/workspace; override using OPEN_MOTION_HOME and OPEN_MOTION_WORKSPACE. A DSH session may choose its own explicit workspace. Existing projects are never migrated or removed automatically.

No standalone release, web deployment, or registry publish for V1. Internal shell/home browser pages are still part of the DSH runtime.

## P2.1 asset library

DSH library gains an Assets tab. Uploaded binary assets are stored by SHA-256 with atomic metadata files under OPEN_MOTION_HOME/assets (20 MB/file, 1 GB and 1000 unique items, archived included). No arbitrary host filesystem path upload. Search, preview, project import history, recent-used filter, archive/restore and create-with-asset. The native MotionAssets tool lists metadata and copies the chosen file through the existing Artifact upload permission path, staging within the agent workspace; the Agent then writes the corresponding Motion asset document. No direct global-path references in film. Archived originals are retained, and completed film uploads remain independently stored. Project association records successful upload, not proof that a scene actually uses the asset. SVG, large media, physical purge, tags, full project lifecycle/brand memory, and host capability discovery are later work. DSH real-host acceptance remains outstanding.

## P2.2 project-scoped creative brief

The existing video library is the project library; there is no second project database. A bounded, versioned-schema studio/brief document lives inside the Motion project DB and is validated by Motion's document checker. MotionProject read/save uses native DSH caller context and existing Artifact/ArtifactData calls, requires a matching document revision (no wildcard), and does not mutate timeline or scenes. Card actions start a native DSH session with the existing film URL, either to continue or review the brief; the user sends the draft. No automatic chat transcript ingestion, global preference learning, custom agent loop, or direct UI brief editor. Project access and new-session workspace permissions still apply. Full project backups retain the DB; source-only exports and alternative-version behavior must be validated separately. P3 will probe real host planning/subagent services before integrating them.

## P3.1 DSH Agent Bridge

Lazy capability probe uses optional host seams: agents, sessionController, llm, planMode, goals, subagents (startActivation or older start), workflowEngine, sessionPersistence and sessionQuery. These are host-level hints only, not a guarantee of an enabled provider or scoped permissions. The read-only MotionRuntime tool reads the calling live agent's model/status and planMode.get(agent), goals.get(agent) presence (never objective or transcript). Settings has a manual diagnostics check; no session data is exposed by its HTTP endpoint. Existing DSH agent/status and session/event lifecycle tracking is reused, not replaced. Guidance directs the agent to existing native planning/delegation tools if actually available, with a single-agent fallback and parent-owned film writes. No direct native goal activation, child spawning or workflow execution yet; P5 will implement and test against the actual installed host. Reference: https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/capability-seams.md and packages/plan/plan-mode/src/index.ts, packages/goal/goal/src/index.ts, packages/subagent/subagent/src/index.ts.

## P4.1 integrated creative assistant

A Studio assistant toolbar button opens a panel inside the existing Motion editor, beside the player and timeline. Three views: actual playable scene list (seek on click), current film assets (passive raster previews, other media type badges), live read-only project brief from the host DB. A single composer sends a bounded request through the existing agent capability and DSH native session; clipboard fallback retains existing behavior. User can request a stable-ID scene revision, an existing asset, global-library search/import through MotionAssets, or brief-only changes through MotionProject. No direct disk access, second chat, second timeline, or cross-origin global-library API. The full owner view only (not inline or guest); variant/ratio/grid editing is intentionally blocked for scoped film edits; split fragments without independent IDs cannot be targeted. Scope is instructional, not yet a hard write authorization boundary. No browser/DSH acceptance yet. P4.2 will improve workbench UI, direct asset import and project brief editing after real-host validation.

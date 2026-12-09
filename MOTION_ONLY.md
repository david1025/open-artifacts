# Open Motion — video-only distribution (P0.1)

This fork retains Open Artifacts' Motion engine, editor, audio, export and shared host services. The initial build profile ships only the Motion built-in type and editor, including the DSH plugin and standalone skill runtime. It does not yet physically remove the upstream source packages: the shared type server has static imports of other type implementations. The full upstream build remains available for regression testing.

## Build and verify

Use Node.js >= 22.18.

```sh
npm ci
npm run test:motion-packaging
npm run build:motion
```

Inspect `plugins/dsh/vendor/artifact-types/` and `skills/open-artifacts/vendor/artifact-types/` (only `motion`), and their `type-server/editors/` directories (only `motion`). For local installation, use the built `plugins/dsh` folder rather than the upstream npm package. Do not publish this fork under upstream package names. The initial profile deliberately keeps shared CLI/server assets until their dependencies are split.

Use a separate Open Artifacts home (`OPEN_ARTIFACTS_HOME`) for testing so an existing upstream daemon does not serve the fork's requests; stop existing daemon instances or use an isolated environment. Runtime identity, release packaging, static skill routing, full UI pruning and end-to-end export tests are still pending. Standalone brand assets can be used; a separate design-system artifact is not shipped by this profile.

## 中文

P0.1 增加视频专用构建配置，仅打包 Motion 类型及编辑器，保留共用运行时。执行 `npm ci`、`npm run test:motion-packaging`、`npm run build:motion`。通过 DSH 本地插件目录安装测试，不使用上游 npm 包名发布。使用独立的 `OPEN_ARTIFACTS_HOME`，避免复用原版 daemon。后续继续拆除无关源码、完善独立品牌、Skill 路由、安装包和视频导出验收。

Upstream: https://github.com/openartifactsai/open-artifacts — Apache-2.0; retain LICENSE and NOTICE.

## P0.2: CI, runtime isolation and video-specific Skill

The Motion CI workflow runs on pushes to motion-only and by manual dispatch. It verifies the TypeScript workspace, packaging and Motion unit tests, builds both distributions and starts each vendored daemon in a temporary home to check that only Motion is registered. It checks the actual rendered Skill as well. Full upstream release workflows are not used to publish this edition.

Video builds now carry edition=motion-only in vendor/runtime.json. Their DSH adapter and standalone launcher default to ~/.agents/open-motion, with OPEN_MOTION_HOME as the explicit override, and pin startup to their own daemon. Do not set OPEN_MOTION_HOME to the upstream home. The DSH plugin package name is still unchanged; install only one version in the same DSH profile until the rename. The video-specific skill keeps the existing /open-artifacts motion command and no longer routes to slides, sheets or other artifact types. The full upstream source remains for the next dependency-pruning phase.

中文：新增 Motion CI，验证构建、Motion 单测、两个发行目录及实际运行时类型列表。视频版独立运行目录默认 ~/.agents/open-motion，可用 OPEN_MOTION_HOME 指定；不再自动选用上游运行时。视频版 Skill 仅处理视频需求。DSH 包名尚未独立，请勿同一 profile 混装原版与视频版。源码裁剪和实际成片导出测试仍待完成。

## P0.3a: prune non-video server assets and close direct type-server entry points

Motion builds no longer compile or ship the artboard support runtime, the Sheets WASM workbook engine, PDF.js reader or PDF character maps. The vendor copier also excludes these files when a previous full build left them behind. The bundled type server registers only Motion and rejects non-video CLI commands and types; its standalone server state is isolated. CI opens a real Motion project via the packaged type server and requests its editor page, in addition to testing the daemon catalog. Shared TypeScript implementations and npm workspace packages are still retained for now; this is asset and entry-point pruning, not a completed source deletion. Full-edition builds are unchanged.

中文：删除视频发行包中非视频专用构建产物（画板 support.js、表格 sheets.wasm、PDF.js 及字符映射）。底层 type-server 注册表只保留 Motion，并限制直接 CLI 命令。CI 增加实际创建 Motion 工程、访问编辑器页面、拒绝 Sheets 的测试。共用服务端源代码及 npm 工作区暂保留，后续拆解静态依赖再物理删除。

## P0.3b: remove non-video editor workspaces and artifact type folders

The seven non-Motion editor packages and eight non-Motion built-in type directories are removed from this fork. The package lock removes their workspace links and dependency records reachable only through the removed editors; versions of retained packages are unchanged. The default build now selects Motion, not the full upstream product. The default unit and E2E commands target Motion; the full upstream test suite and publishing workflows are not supported on this branch. Shared core packages and server implementations are intentionally retained for the next separation step, including the design-system core used by editor-kit. Do not publish under upstream npm names.

中文：物理删除七个非视频编辑器和八个非视频类型目录，清理它们独占的 lockfile 依赖。默认构建与测试均面向 Motion。保留共享服务端仍引用的核心包和公共组件，下一阶段再拆除；不宣称已经完成所有非视频核心源码删除。原版 main 分支保留。

## P0.3c: remove dashboard and whiteboard server implementations

The source type registry itself now registers only Motion, not just the compiled profile. Removed the dashboard refresh implementation, whiteboard-specific database validation, their type-server implementations and legacy dedicated tests, data-core, whiteboard-core, wasm-data-rules and wasm-wb-geom npm workspaces. Removed their package dependencies and build targets. Legacy TypeName and title strings remain temporarily for shared protocol compatibility; explicit hosted type lists are filtered to supported types. Shared docs/sheets routes and other core packages still exist pending further refactoring; Rust crate sources are retained for now, but no longer built into these deleted npm workspaces. CI now also runs Motion type-server, stills and title tests.

中文：删除 Data、Whiteboard 核心及其专属 WASM 工作区和服务端实现，源码注册表只允许 Motion；移除旧刷新路由实现和白板专用 DB 校验。CI 增加真实源码注册表及 Motion Type Server 测试。其他共享模块和 Rust 历史源码暂保留，不宣称所有非视频核心均已删除。

### P0.3c CI repair

Removed the legacy dashboard-only connector-sharing implementation, its routes now return 404, and its dedicated tests. Generic MCP connector access remains. The Motion definition is checked as `TypeDefinition` before the transitional sparse registry is exposed through the existing legacy index signature. Full TypeScript checking remains enabled.

## P0.3d.1: remove design and slide rendering workspaces

Deleted design-core, slides-core, dc (artboard runtime), canvas-engine, wasm-canvas and export-kit, which no retained workspace declares as a dependency after the type registry was simplified. Motion retains its own motion-export and wasm-export packages; design-system-core remains because shared editor-kit uses it. The dead artboard build entry is removed. The lockfile and npm/WASM target lists are updated; CI asserts the six directories remain absent and adds the film upgrade regression tests. Docs and Sheets server implementations and their cores are still present, pending extraction from the shared server. Rust workspace sources and lockfile remain unchanged. The full upstream edition is not a supported build on this fork.

中文：本轮物理删除 Design/Slides 核心、通用画板运行时、画布引擎及画布 WASM、旧导出工具包。保留 Motion 专属视频导出和设计系统公共依赖，未删除 Docs/Sheets 服务端及其核心。下一轮继续解耦，不以跳过类型检查代替修复。

## P0.3d.2: remove Docs and Sheets server implementations

Removed Docs/Sheets host, stores, HTTP and agent action dispatch, CLI commands, dedicated document-comment creation and build targets. Motion retains its shared comment replies, upload, project DB, history and export. Removed docs-core, sheets-core, wasm-sheets and PDF.js dependencies. Shared protocol and frontend compatibility types remain, as does the design-system core needed by editor-kit. Historical Rust sources remain. Dedicated removed-feature tests are deleted; Motion CI and type checking remain enabled.

### P0.3d.2 CI repair

Removed the Cloudflare-only Sheets WASM adapter and its bundler alias and asset copy. The Cloudflare build no longer assumes the removed Page type or artboard support.js exists. Added a packaging regression assertion. Cloudflare deployment itself is not covered by Motion CI and has not been verified.

## P0.4: video studio library

The DSH sidebar, local library and site library opt into Motion-only presentation: only video projects and Motion creation, a responsive New video start panel, video-oriented Chinese/English copy, no generic new-session or shared-link import entry, no type management or upstream release/update sections in that view. Folder management, search, sharing, grid/list and existing film editing remain. These are presentation changes; the generic backend import and settings APIs have not been removed, and independent updater/identity work is still pending. No browser screenshot or manual DSH acceptance has been performed.

## P1: DSH-only preview distribution

See [STUDIO_ROADMAP.md](STUDIO_ROADMAP.md). The DSH plugin package, sidebar ID, locale namespace, host routes, skill command and Cordis registration have distinct Open Motion identities. Native tool names and internal daemon APIs are intentionally unchanged; simultaneous enablement with the upstream plugin is not supported yet. Preview updates are disabled and CI builds a local .tgz, extracts it and runs the existing runtime smoke checks. The independent Skill source remains as internal launcher support but is not built or published for V1. Actual DSH installation and film export are still pending.

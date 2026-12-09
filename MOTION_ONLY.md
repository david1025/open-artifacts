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

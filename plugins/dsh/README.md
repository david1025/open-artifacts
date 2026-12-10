# Open Motion Studio for DeepSeek Harness

This fork's DSH-only video studio uses package **dsh-open-motion**, command **/open-motion motion**, and the existing Motion editor. It is not the upstream dsh-open-artifacts npm package.

中文安装、升级、备份及验收：[DSH 安装与验收指南](../../docs/open-motion-acceptance.zh-CN.md)。

## Install a preview

1. Download the dsh-open-motion-preview artifact from a successful Motion CI run on motion-only. Extract the outer ZIP; keep the .tgz intact and check SHA256SUMS.txt and motion-build.json.
2. Close active production/export and back up projects and the isolated runtime home. Do not run the upstream plugin in the same profile (native Artifact tool names are shared).
3. Use DSH's local plugin installation entry if the installed host offers it. For the web CLI profile only: `dsh plugin --profile web add /absolute/path/dsh-open-motion-0.26.2.tgz`. Restart the host. Desktop install UI and later DSH versions still need acceptance.
4. Open Open Motion Studio in the sidebar, choose a starter or use `/open-motion motion` in a native conversation. Complete and send the draft yourself.

The package and protocol baseline is 0.26.2; the build manifest identifies the exact commit and checksum. Do not infer upgrade success from that version alone. Keep the prior archive, stop the previous isolated daemon with its own launcher and OPEN_MOTION_HOME before replacing the package, and restart DSH. Never delete the runtime home or project folders to fix a plugin upgrade.

## Capabilities and boundaries

The native tools are Artifact, ArtifactData, ArtifactComments, MotionRuntime, MotionProject, and MotionAssets. Optional DSH planning, model and delegation services are detected, not guaranteed to be authorized. The existing Motion film remains the only source of truth. Scene and asset scopes guide the Agent; they are not a separate hard permission boundary.

The default isolated runtime home is ~/.agents/open-motion (OPEN_MOTION_HOME); OPEN_MOTION_WORKSPACE overrides its default workspace. Projects can instead be stored in the native session's workspace. Back up both locations. The plugin vendors its Motion runtime; no npm registry auto-update. Do not set its home to the upstream runtime home.

## Build and release

Use Node >=22.18 (CI uses 24): `npm ci`, `npm run typecheck`, `npm test`, `npm run test:dsh-identity`, `npm run build:dsh`, `npm run pack:dsh`.

Motion CI uploads a verified installation archive, SHA256SUMS.txt and motion-build.json. A manual workflow dispatch with draft_release enabled creates a draft GitHub prerelease only, for motion-only after CI passes. Review the acceptance evidence before publishing. No registry publication, automatic release or claim of real DSH testing.

Original project: https://github.com/openartifactsai/open-artifacts (Apache-2.0; retain LICENSE and NOTICE).

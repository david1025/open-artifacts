# Open Artifacts for Doubao Work

[中文](README.zh-CN.md)

For Doubao Work (豆包工作, ByteDance's desktop agent app), in tasks that run on your own computer (「本地电脑」, Local
computer). Slide decks, design canvases, whiteboards, spreadsheets, data dashboards, docs, animated films and design
systems as folders of files that open in one local page where you view, edit, comment and export. Nothing else to
install: Doubao Work's own Node.js runs it, and the first use downloads the Open Artifacts runtime (about 26 MB, 75 MB
unpacked).

## Install

`open-artifacts agents list` shows whether Doubao Work is on this computer and which version of the plugin it has
(Desktop: **Agent plugins** in the sidebar). The version is read from the skill Doubao Work copies from the plugin
when a task starts, `…/DoubaoWork/<profile>/.doubaowork/agent_mode/workspace/.user_skills/open-artifacts/SKILL.md` (under
`~/Library/Application Support/` on macOS). Open Artifacts does not install into Doubao Work, which has no command line
for plugins: it gives the steps (`open-artifacts agents guide doubao`, Desktop: **Steps**).

1. Get the plugin, `open-artifacts-doubao.zip`: from the **Assets** of a
   [GitHub Release](https://github.com/openartifactsai/open-artifacts/releases), or with
   `open-artifacts agents prepare doubao` (Desktop: **Prepare the ZIP**), which writes the one this Open Artifacts
   carries to `<home>/agent-plugins/doubao/open-artifacts-doubao.zip` (nothing is downloaded). From a source checkout,
   `node scripts/build-plugins.mjs` writes `dist/plugins/open-artifacts-doubao.zip`.
2. In Doubao Work, open 「插件 · 技能」 (Plugins · Skills) in the sidebar and the 「插件」 (Plugins) tab, choose
   「+ 添加」 (Add) at the top right, then 「上传插件」 (Upload plugin), and pick the ZIP.

It is a personal plugin: only you see it. It shows as **Open Artifacts**, turned on, under Settings →
「插件·技能·连接器」 → 「插件」 → 个人 (Personal). Doubao Work gives a personal upload a version of its own (1.0.0) and does
not show the one in the ZIP; `agents list` reads the real one from the skill. Doubao copies the skill into its
`.user_skills/` folder when the next task starts.

`agents list` looks for Doubao Work on macOS only: where it keeps its files on other systems is not known. To remove
the plugin, open 「管理」 (Manage) in the 「插件」 tab of 「插件 · 技能」.

## Use it

1. Start a task that runs on 「本地电脑」 (Local computer). Doubao Work's cloud sandbox has no Open Artifacts daemon and
   cannot reach pages on `127.0.0.1`.
2. Name Open Artifacts in the request: 「用 Open Artifacts 做一份 6 页的路演幻灯片」. A plain 「做一份幻灯片」 goes to
   Doubao's own PPT skill. You can also pick Open Artifacts under 「技能」 (Skills), or type `/` in the message box and
   choose it.
3. The agent writes the artifact, checks it and opens it in your browser, and gives you the link in its reply.

## Upgrade

Upload the new ZIP the same way: from the new release's Assets, or run `open-artifacts agents prepare doubao` again
after updating Open Artifacts. The new plugin downloads its own version the first time it runs, unless a runtime at
least that new is already on the computer.

## What it adds

| Part | File | Does |
|---|---|---|
| Manifest | `plugin.json` | the name `open-artifacts`, and `extensions["com.doubao"]`: the name, description (Chinese and English) and icon Doubao Work shows |
| Icon | `com.doubao/assets/plugin-icon.png` | 512×512 |
| Skill `open-artifacts` | `skills/open-artifacts/SKILL.md` | how to pick the type, create, fill, check and show an artifact, rendered for Doubao (the command line only), with the front matter Doubao Work takes (`name`, a `description` of at most 300 characters, `metadata`) |
| | `skills/open-artifacts/reference/new-type.md` | the guide to making an artifact type of your own |
| Launcher | `skills/open-artifacts/scripts/open-artifacts.mjs` | about 90 KB, Node's built-ins only: finds or downloads the runtime and runs it |

Plus `LICENSE` and `NOTICE`: seven files, a ZIP of about 75 KB. There are no hooks, no MCP server and no runtime in it.
Doubao Work refuses hooks in a personal plugin, drops a CLI connector (`com.doubao/cli.json`), takes only remote HTTPS
MCP servers, and limits a plugin to 16 MB, which the runtime does not fit in.

## How it runs

The agent runs the launcher with the skill folder's full path, quoted, since Doubao Work keeps skills under
`Application Support`:

```bash
node "<skill>/scripts/open-artifacts.mjs" artifact '{"action":"list","scope":"types"}'
```

The launcher:

1. Picks the highest runtime on this computer, registered in `<home>/runtimes.json` (Open Artifacts Desktop and other
   apps register theirs) or in `<home>/runtime/<version>/`, whose version is at least the plugin's and whose Harness
   API versions fit, within your `runtime.pin`. `<home>` is `~/.agents/open-artifacts` (or `$OPEN_ARTIFACTS_HOME`).
2. When there is none, downloads exactly the plugin's version of `@openartifactsai/cli` (a tarball of about 26 MB),
   never the latest. It asks the registry npm is set to first (in Doubao Work, its mirror, npmmirror), and
   `https://registry.npmjs.org/` when that one lacks the version; `OPEN_ARTIFACTS_REGISTRY`, or `runtime.registry` in `settings.json`, names the only one to
   use. The download carries no credentials. It is refused unless its sha512 matches the registry's, unpacked into a
   staging folder and renamed to `<home>/runtime/<version>/`. A download cut off leaves nothing behind, and the next
   command starts it again. The agent sees how it goes on stderr.
3. Runs that runtime's `scripts/open-artifacts.mjs` with the same arguments, as harness `doubao`
   (`OPEN_ARTIFACTS_HARNESS`, unless one is set) with `OPEN_ARTIFACTS_PLUGIN_DIR` set to the skill folder, and passes
   its exit code on. Doubao Work's own credentials (variables whose names start with `DOUBAO_` and contain `TOKEN`,
   `KEY` or `SECRET`) are taken out of the runtime's environment; their values are never read.

`open-artifacts runtime update` is refused inside an agent's session. The launcher downloads only the version the
plugin was built with, which you chose when you installed the plugin; it never changes the pin. It downloads nothing
when the computer turns runtime downloads off (`OPEN_ARTIFACTS_RUNTIME_UPDATE=off`, or `"runtimeUpdate": "off"` in the
machine policy file), and when your pin keeps out the plugin's version and every newer one. The command then stops and
says what to do in your own terminal: install Open Artifacts Desktop, or run
`npm install -g @openartifactsai/cli@<version>` and then `open-artifacts daemon restart`; for the pin,
`open-artifacts runtime pin --clear`.

To see which runtime runs, without downloading or starting anything:

```bash
node "<skill>/scripts/open-artifacts.mjs" runtime-path
```

It prints JSON: the runtime's folder, entry, version and source, the version the plugin needs, the home, the pin, and,
when no runtime fits, where the first call would download from (or why it would not).

## Where artifacts go

New artifacts go in the task's own folder, `~/DoubaoWork/chats/<date>/<slug>`: `artifacts/<slug>`. Each Doubao task
is one session (`MCP_VM_CONVERSATION_ID`, the same across the task's turns), so an artifact belongs to the task that
made it.

To keep them under your own Open Artifacts folder instead (`~/OpenArtifacts/<project>/<slug>`), run
`open-artifacts config set artifactsLocation home` in your terminal. Whether Doubao Work asks before its agent writes
outside the task folder was not measured; when it cannot write there, the agent sends the files through the daemon.
See [Settings](../../docs/settings.md).

The skill's own folder is never taken for a workspace: a command run from there makes its artifact in your Open
Artifacts folder.

## Opening artifacts

Pages open in your computer's browser. The agent gives you the link (`view_url`) in its reply.

## Send to Doubao

Doubao Work cannot be woken from outside, and a personal plugin has no hooks. So when you press "Send to Doubao" on a
page (or name Doubao with `@` in a comment, or ask in the Ask pane), the page says the comments wait. The agent says so
too whenever it gives you a link. Go back to the task that made the artifact and say 「看评论」 ("check the comments"):
the agent reads them, makes the changes, checks the artifact and replies in the threads, resolving them. They also come
along in the result of the agent's next Open Artifacts command in that task.

## Publish to a server

The plugin has no setting for it. Put the site in `~/.agents/open-artifacts/preset.json`
(`{ "OPEN_ARTIFACTS_REMOTE": "https://artifacts.example.com" }`), or link one yourself with
`open-artifacts remote add <name> <https://host>`. See [the plugins README](../README.md#use-a-server-instead-of-this-computer).

## The profile

`packages/daemon/harnesses/doubao.json`: level L1, `entry: "cli"` (the agent reaches the daemon through the command
line), `sessionEnv: "MCP_VM_CONVERSATION_ID"`, `markers: ["DOUBAO_OFFICE_AGENT_NAME"]` (set in every command Doubao's
agent runs, so the commands that are yours alone, such as `runtime update`, are refused there), `wake: ["inbox"]` with
`wakesIdle: false`, `open: "browser"`, `caps.tools: "cli"` and `policy.artifacts: "workspace"`. Its `rules` tell the
agent that nothing sent from a page can start a turn: whenever it gives a `view_url`, it tells you to come back to the
task and say 「看评论」 after sending, then reads what was sent with `comments '{"action":"read",…}'`; it starts no
background `wait`, since Doubao Work cannot tell it when one ends. The profile has no `generate`, so a page that asks a
model (`use("sample")`) is not offered Doubao's.

## What was checked

In Doubao Work 2.40.3 on macOS, this plugin uploaded as a personal plugin and used in a 「本地电脑」 task: asked by
name, the agent made a deck (its files written in the task folder's `artifacts/`), ran the check and opened it, with
the link in its reply. A request sent from the page's Ask pane waited; after 「看评论」 the agent read it, changed the
deck, checked it again and replied in the thread, resolving it. With no runtime on the computer, the first call
downloaded about 26 MB in 4 seconds from `registry.npmjs.org`. With the profile's rules as they are now, the agent
ended the reply that gave the link to a doc it made by telling you to come back and say 「看评论」.

Measured before, with a test plugin: hooks are refused at upload, `com.doubao/cli.json` is dropped, and the skill folder
is copied to `.user_skills/<skill>/` with its scripts still executable. In a local-computer task the agent's shell runs
in the task folder with Doubao's Node.js 22 and npm (its registry set to npmmirror) first on `PATH`, can write the home
folder, reach `127.0.0.1` and leave a process running, and has `DOUBAO_OFFICE_AGENT_NAME` and `MCP_VM_CONVERSATION_ID`
set.

The ZIP's rules, the launcher (choosing a runtime, the registries, a sha512 that does not match, two downloads at once,
the machine policy, the environment the runtime gets) and the profile are unit tests (`plugins/doubao/test/`,
`packages/daemon/test/doubao-package.test.ts`). The `doubao` end-to-end suite unpacks the built ZIP where Doubao Work
puts a skill and runs it as Doubao does, in a task folder, with a fake npm registry: the first call downloads and
installs the runtime, the artifact lands in the task folder owned by `doubao:<MCP_VM_CONVERSATION_ID>`.

Not checked: Windows, and a download over a slow connection inside one Doubao command.

/**
 * The plugin's own words, beside the page's (`@openartifactsai/library-page`): what a new session's input starts with
 * (`prompt.*`, page-host.ts) and the chat cards (`card.*`, components/EventCards.tsx). They are registered with the
 * page's under one namespace (index.tsx), so a host translate function bound to it knows both.
 */
import { en as pageEn, fill, zh as pageZh } from '@openartifactsai/library-page/words';

/** Chinese. The keys of the plugin's own words. */
export const dshZh = {
  'runtime.title': "DSH 原生能力检测",
  'runtime.description': "只检测当前宿主服务，不代表会话已授权工具。缺少可选能力时使用当前 Agent 创作。",
  'runtime.check': "检测 / 刷新",
  'runtime.detected': "检测到服务",
  'runtime.not-detected': "未检测到",
  'runtime.built-in': "插件内置",
  'runtime.agent': "原生 Agent",
  'runtime.session': "原生会话",
  'runtime.model': "模型运行时",
  'runtime.planning': "计划模式",
  'runtime.goal': "持续目标",
  'runtime.delegation': "子智能体",
  'runtime.workflow': "工作流",
  'runtime.sessionMemory': "会话持久化",
  'runtime.sessionSearch': "会话检索",
  'runtime.projectMemory': "项目创作简报",
  'runtime.loading': "检测中…",
  'runtime.error': "检测失败，请重试。",
  'project.resume': '继续创作（新会话）',
  'project.brief': '查看 / 修改创作简报',
  'project.resumePrompt': '继续现有视频工程 {url}。先用 MotionProject read 读取项目简报，再读取实际影片状态。不要新建工程。我的修改需求：',
  'project.briefPrompt': '读取现有视频工程 {url} 的 MotionProject 简报，展示目标、受众、视觉风格、约束、已确认决策及下一步。简报不存在就说明，不要擅自创建或修改视频；我确认后再保存简报。',
  'assets.title': "素材中心",
  'assets.subtitle': "上传过的素材可以在不同视频中重复使用。",
  'assets.upload': "上传素材",
  'assets.drop': "拖拽文件到此处，或点击上传",
  'assets.limit': "图片、视频、音频、字体；单文件最多 20 MB。暂不支持 SVG。",
  'assets.search': "搜索素材名称或 ID",
  'assets.all': "全部",
  'assets.image': "图片",
  'assets.video': "视频",
  'assets.audio': "音频",
  'assets.font': "字体",
  'assets.recent': "最近使用",
  'assets.archived': "已归档",
  'assets.loading': "加载中…",
  'assets.empty': "没有符合条件的素材",
  'assets.refresh': "刷新",
  'assets.archive': "归档",
  'assets.restore': "恢复",
  'assets.download': "下载",
  'assets.use': "用此素材创作",
  'assets.copy': "复制素材 ID",
  'assets.copied': "已复制",
  'assets.projects': "已导入 {count} 个工程",
  'assets.prompt': "使用素材 ID {id}（通过 MotionAssets 查询并导入），帮我创作视频：",
  'assets.error': "操作失败：{message}",
  'assets.project': "按工程筛选",
  'assets.allProjects': "所有工程",
  'prompt.slides': '帮我做一份幻灯片，主题是：',
  'prompt.design': '帮我设计：',
  'prompt.design-system': '帮我做一套设计系统，品牌是：',
  'prompt.data': '帮我做一个数据看板，数据是：',
  'prompt.docs': '帮我写一份文档，内容是：',
  'prompt.motion': '帮我创作一段视频，主题、风格、时长和画面比例是：',
  'prompt.whiteboard': '帮我在白板上画出：',
  'prompt.sheets': '帮我做一张表格，用来：',
  'prompt.generic': '帮我做一个{type}：',
  'prompt.folder': '（新建时传 library_folder: "{folder}"，放进作品库的这个文件夹。）',
  'card.comment': '已将对“{title}”的评论发给 Agent',
  'card.request': '已将“{title}”上的 {label} 发给 Agent',
  'card.message': '已将关于“{title}”的消息发给 Agent',
  'card.view': '查看评论',
  'card.more': '显示位置',
  'card.less': '收起位置',
  'card.requestLabel': '请求',
  'card.from': '来自 {name}（{role}，不是所有者）',
  'card.selectionShow': '显示所选内容',
  'card.selectionHide': '收起所选内容',
  'card.selectionMore': '还有 {count} 项',
  'card.task': '“{title}”上的 {action} 已完成，结果已发给 Agent',
  'card.taskFailed': '“{title}”上的 {action} 失败，结果已发给 Agent',
};

/** A key of the plugin's own words. */
export type DshKey = keyof typeof dshZh;

/** Whether a string is a key of the plugin's own words (for keys made from a type id). */
export const isDshKey = (key: string): key is DshKey => Object.prototype.hasOwnProperty.call(dshZh, key);

/** English. */
export const dshEn: Record<DshKey, string> = {
  'runtime.title': "Native DSH capability check",
  'runtime.description': "Service detection does not prove scoped tool access. Missing optional services fall back to the current agent.",
  'runtime.check': "Check / refresh",
  'runtime.detected': "Service detected",
  'runtime.not-detected': "Not detected",
  'runtime.built-in': "Built in",
  'runtime.agent': "Native agent",
  'runtime.session': "Native sessions",
  'runtime.model': "Model runtime",
  'runtime.planning': "Plan mode",
  'runtime.goal': "Persistent goal",
  'runtime.delegation': "Subagents",
  'runtime.workflow': "Workflow",
  'runtime.sessionMemory': "Session persistence",
  'runtime.sessionSearch': "Session search",
  'runtime.projectMemory': "Project brief",
  'runtime.loading': "Checking…",
  'runtime.error': "Check failed. Try again.",
  'project.resume': 'Continue in new session',
  'project.brief': 'Review / edit creative brief',
  'project.resumePrompt': 'Continue existing film {url}. Read MotionProject and the actual film state first. Do not create another project. My revision: ',
  'project.briefPrompt': 'Read the MotionProject brief for existing film {url}, show its goal, audience, style, constraints, confirmed decisions and next steps. Report if absent; do not change film or save until I confirm.',
  'assets.title': "Assets",
  'assets.subtitle': "Reuse uploaded media across video projects.",
  'assets.upload': "Upload assets",
  'assets.drop': "Drop files here or click Upload",
  'assets.limit': "Images, videos, audio and fonts; up to 20 MB per file. SVG is not supported yet.",
  'assets.search': "Search asset name or ID",
  'assets.all': "All",
  'assets.image': "Images",
  'assets.video': "Videos",
  'assets.audio': "Audio",
  'assets.font': "Fonts",
  'assets.recent': "Recently used",
  'assets.archived': "Archived",
  'assets.loading': "Loading…",
  'assets.empty': "No matching assets",
  'assets.refresh': "Refresh",
  'assets.archive': "Archive",
  'assets.restore': "Restore",
  'assets.download': "Download",
  'assets.use': "Create with asset",
  'assets.copy': "Copy asset ID",
  'assets.copied': "Copied",
  'assets.projects': "Imported into {count} projects",
  'assets.prompt': "Use asset ID {id} (find and import with MotionAssets), and create a video about: ",
  'assets.error': "Operation failed: {message}",
  'assets.project': "Filter by project",
  'assets.allProjects': "All projects",
  'prompt.slides': 'Make me a slide deck about: ',
  'prompt.design': 'Design this for me: ',
  'prompt.design-system': 'Make me a design system for this brand: ',
  'prompt.data': 'Make me a dashboard from this data: ',
  'prompt.docs': 'Write me a doc about: ',
  'prompt.motion': 'Create a video. The topic, visual style, duration and aspect ratio are: ',
  'prompt.whiteboard': 'Lay this out on a whiteboard: ',
  'prompt.sheets': 'Make me a spreadsheet for: ',
  'prompt.generic': 'Make me a {type}: ',
  'prompt.folder': '(When you create it, pass library_folder: "{folder}" to file it in this library folder.)',
  'card.comment': 'Comment on “{title}” sent to agent',
  'card.request': '{label} on “{title}” sent to agent',
  'card.message': 'Message on “{title}” sent to agent',
  'card.view': 'View thread',
  'card.more': 'Show where',
  'card.less': 'Hide where',
  'card.requestLabel': 'Request',
  'card.from': 'From {name} ({role}, not the owner)',
  'card.selectionShow': 'Show what was selected',
  'card.selectionHide': 'Hide what was selected',
  'card.selectionMore': 'and {count} more',
  'card.task': '{action} on “{title}” finished; result sent to agent',
  'card.taskFailed': '{action} on “{title}” failed; result sent to agent',
};

/** The dictionaries registered under the namespace: the page's words and the plugin's. */
export const zh = { ...pageZh, ...dshZh };
export const en = { ...pageEn, ...dshEn };

/** The plugin's words with `{name}` placeholders filled. */
export type DshTranslate = (key: DshKey, params?: Record<string, string>) => string;

/** English, for when the host has no locale service. */
export const dshFallback: DshTranslate = (key, params) => fill(dshEn[key] ?? key, params);

/** A translate function of the host's (`ctx.locale.bind(ns)`), or the fallback. */
export function dshTranslator(bound: ((key: string, params?: Record<string, string>) => string) | undefined): DshTranslate {
  if (typeof bound !== 'function') return dshFallback;
  return (key, params) => {
    const text = bound(key, params);
    // A host that leaves the placeholders to the caller, or does not know the key.
    return typeof text === 'string' && text !== key ? fill(text, params) : dshFallback(key, params);
  };
}

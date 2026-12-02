import { isPresentationTrack } from '../data/selectors';
import type { ContentBundle, Release, Topic, TopicTrack } from '../types/content';

export type AgentPromptStage = 'add-run' | 'run-matrix' | 'judge-run' | 'create-topic' | 'publish-prep';

export interface AgentPromptPack {
  stage: AgentPromptStage;
  title: string;
  skillName: string;
  skillPath: string;
  summary: string;
  prompt: string;
}

function getWorkspaceHint(bundle: ContentBundle): string {
  return bundle.workbench?.workspaceDir ?? '../personal-bench-content/local-workspace';
}

/** 课题在提示词里的称呼；展示型课题不分档，不带「S 档」 */
function topicTag(topic: Topic, track: TopicTrack): string {
  return isPresentationTrack(track) ? topic.title : `${topic.title} · ${track.id} 档`;
}

export function buildCreateTopicPrompt(bundle: ContentBundle): string {
  const ws = getWorkspaceHint(bundle);
  const existingIds = bundle.topics
    .filter((t) => !t.isDemo)
    .map((t) => t.id)
    .join(', ');

  return [
    '请你作为 PersonalBench 课题设计助手，帮我把下面的一句话想法直接做成一道首屏好看、自带蓝图封面的本地课题。',
    '',
    '## 参考规范（若在仓库内运行请先阅读）',
    '- Skill：`skills/pb-create-topic/SKILL.md`',
    '- 封面规范与范例：`skills/_shared/cover-spec.md`、`skills/_shared/covers/`',
    '- 快题模板（推荐单文件 HTML）：`skills/_shared/templates/topic-quick-html.json`',
    '',
    '## 当前上下文',
    `- 本地课题落盘目录：\`${ws}/topics/<topicId>.json\` 与 \`${ws}/topics/<topicId>.cover.svg\``,
    `- 已被占用的题号（请勿冲突）：${existingIds || '暂无'}`,
    '',
    '## 执行要求',
    '1. 只要描述已明确考什么交付，直接按快题规格（Q01/L01 起步，单档 S）出题并生成定制 `cover.svg`，不要反问一堆问题。',
    '2. 严守简洁字数：`title <=12字`、`tagline <=16字`、`brief <=40字`、`highlights` 固定 3 条，并配 100 分参考维度与 P0 门槛。',
    '3. 写入 JSON 与 `<topicId>.cover.svg` 后，运行：',
    '   `node scripts/pb-validate.mjs`',
    '   `node scripts/pb.mjs kit <topicId> S`',
    '   确保 0 错误后向我汇报。',
    '',
    '我的课题想法如下：',
    '（在此补充你的课题描述、参考图或需求……）',
  ].join('\n');
}

export function buildAddRunPrompt(
  bundle: ContentBundle,
  topic: Topic,
  track: TopicTrack,
  release?: Release
): string {
  const ws = getWorkspaceHint(bundle);
  const releaseFile = `${ws}/releases/${topic.id}-${track.id}.json`;
  const artifactRoot = `${ws}/artifacts/${topic.id}/<runId>/`;
  const existingRuns =
    release && release.runs.length > 0
      ? release.runs.map((r) => `\`${r.id}\` (${r.combo})`).join('、')
      : '尚无已录入条目';

  return [
    `请你帮我向 PersonalBench 课题 \`${topic.id}\`（${topicTag(topic, track)}）录入一条新解决方案 / 交付作品。`,
    '',
    '## 参考规范（若在仓库内运行请先阅读）',
    '- Skill：`skills/pb-add-run/SKILL.md`',
    '- Schema：`skills/_shared/schema.md`',
    '',
    '## 目标落盘路径',
    `- 结果 JSON（若已存在则按 run.id 增量追加，勿删旧记录）：\`${releaseFile}\``,
    `- 作品实体文件目录：\`${artifactRoot}\``,
    `- 当前已有条目：${existingRuns}`,
    '',
    '## 作品与数据红线（前端按字段自动呈现，可自由组合）',
    '- 截图/视频/多帧图/可交互静态网页请复制到作品目录，JSON 内 `src` 写成 `/local-artifacts/' +
      `${topic.id}/<runId>/<file>` +
      '`（网页目录指向 `index.html`，类型为 `live-preview`）。',
    '- 若该解决方案涉及多模型 / 多角色接力，填写 `pipeline[]`（每步的 `role`、`actor`、`handoff`），页面会自动渲染协作步骤条。',
    '- 若希望记录该方案的思路与取舍，填写 `approach`、`approachSummary` 与 `tradeoffs`（`pros` / `cons` / `bestFor`），页面会自动呈现取舍剖析。',
    '- **A08 红线**：凡我未提供的 `model`、`harness`、`reasoningTier`、`runEnvironment`、`costUsd`、`timeImpl` 一律写 `null`，严禁猜测或写 `"未知"`。',
    '- **A11 / A12 红线**：尚未打分时 `scores` 留 `[]`（严禁以 `0` 分占位）；若 `p0` 为 `FAIL`，必须填写 `statusReason` 或 `p0FailedItems`。',
    '',
    '## 收尾校验',
    `写入后运行 \`node scripts/pb-validate.mjs --file ${releaseFile}\` 确保 0 错误。`,
    '',
    '本次要录入的方案/作品目录与说明如下：',
    '（在此贴入作品路径、截图位置、协作过程或技术思路……）',
  ].join('\n');
}

export function buildJudgeRunPrompt(
  bundle: ContentBundle,
  topic: Topic,
  track: TopicTrack,
  release?: Release
): string {
  const ws = getWorkspaceHint(bundle);
  const releaseFile = `${ws}/releases/${topic.id}-${track.id}.json`;
  const dims = track.dimensions ?? topic.sharedDimensions ?? [];
  const p0List = [...(topic.sharedP0 ?? []), ...(track.p0 ?? [])];

  const rubricBlock =
    dims.length > 0
      ? [
          '## 本题参考评分维度（如需打分按此口径；若只做定性取舍复盘可跳过打分）',
          ...dims.map((d) => `- \`${d.id}\` · ${d.label}（满分 ${d.max}）：${d.rule}`),
        ].join('\n')
      : '## 复盘维度\n- 本课题未设固定 100 分细则，请聚焦各方案的核心思路差异、协作交接、优缺点取舍（`tradeoffs`）与首屏总结（`shortConclusion`）。';

  const p0Block =
    p0List.length > 0
      ? ['## P0 一票否决门槛', ...p0List.map((p) => `- ${p}`)].join('\n')
      : '';

  const runList =
    release && release.runs.length > 0
      ? release.runs.map((r) => `- \`${r.id}\`：${r.combo}`).join('\n')
      : '- （请先读取目标 release 文件确认待评 runs）';

  return [
    `请你按 PersonalBench 规范，为课题 \`${topic.id}\`（${topicTag(topic, track)}）补充独立评分或方案取舍复盘。`,
    '',
    '## 参考规范（若在仓库内运行请先阅读）',
    '- Skill：`skills/pb-judge-run/SKILL.md`',
    '- Schema：`skills/_shared/schema.md`',
    `- 目标结果文件：\`${releaseFile}\``,
    '',
    '## 当前已录入作品',
    runList,
    '',
    p0Block,
    p0Block ? '' : null,
    rubricBlock,
    '',
    '## 评分与隐私红线',
    '1. **A03 独立评委不求均值**：若打分，请在 `scoringSets[]` 新增独立评委条目并写入对应 `run.scores[]`，严禁与已有评委求均值；未经我明确指定，**不要修改 `primarySetId`**。',
    '2. **可自由共存**：评委打分与方案 `tradeoffs` / `pipeline` 可同时存在于同一条交付上，互不冲突。',
    '3. **A11 / A12**：未评审的作品直接省略评分条目（不要写 `0`）；凡判 `0` 分或 `p0: "FAIL"` 必须写明真实原因。',
    '4. **隐藏笔记隔离**：仅内部参考的评语须写成 `{ "text": "...", "withheld": true }`，不混入公开评语。',
    `5. 完成后运行 \`node scripts/pb-validate.mjs --file ${releaseFile}\` 确保 0 错误。`,
  ]
    .filter((x) => x !== null)
    .join('\n');
}

export function buildPublishPrepPrompt(bundle: ContentBundle): string {
  const ws = getWorkspaceHint(bundle);
  return [
    '请你按 PersonalBench 规范，帮我执行一次「脱敏与公开构建预检」。',
    '',
    '## 参考规范',
    '- Skill：`skills/pb-publish-prep/SKILL.md`',
    `- 本地工作区：\`${ws}\``,
    '',
    '## 请按步骤核查并汇报',
    '1. 运行 `node scripts/pb-validate.mjs`，列出所有本地课题与结果的错误和提醒。',
    '2. 核对哪些课题计划加入公开白名单（确认不含未定稿草案或内置结构示例 `isDemo`）。',
    '3. 若我已生成导出包或构建了 `dist/`，运行 `node scripts/pb-validate.mjs --check-export dist/data/content.json` 确认零隐私泄露。',
    '4. 只输出预检结论与待我拍板的清单，**不要擅自执行 git commit / push 或部署**。',
  ].join('\n');
}

export function buildRunMatrixPrompt(
  bundle: ContentBundle,
  topic: Topic,
  track: TopicTrack
): string {
  const ws = getWorkspaceHint(bundle);
  return [
    `请你使用 PersonalBench 流水线，帮我用多个模型/工具组合代跑课题 \`${topic.id}\`（${topicTag(topic, track)}），并自动截图收录进本地展厅。`,
    '',
    '## 参考规范',
    '- Skill：`skills/pb-run-matrix/SKILL.md`',
    `- 运行包与结果目录：\`${ws}/kits/${topic.id}-${track.id}/\` 与 \`${ws}/runs/${topic.id}/${track.id}/\``,
    '',
    '## 执行步骤',
    `1. 先运行 \`node scripts/pb.mjs doctor\` 与 \`node scripts/pb.mjs kit ${topic.id} ${track.id}\` 生成干净运行包（只含 PROMPT.md，不含评分标准）。`,
    `2. 优先用 \`node scripts/pb.mjs run ${topic.id} ${track.id}\` 驱动 \`agy\` / \`Cursor\` CLI 在隔离目录完成交付；若部分 CLI 尚未安装，也可按工作流派出不同模型子 Agent 在各自隔离目录完成并写入 \`meta.json\`。`,
    `3. 运行 \`node scripts/pb.mjs ingest ${topic.id} ${track.id}\` 自动截取 1440px 与 390px 双图、探测控制台报错与溢出并写入草稿 release。`,
    '4. 严守 A08/A11/A12：未知字段写 `null`，未评分前 `scores` 保持 `[]`，失败必须附原因。',
  ].join('\n');
}

export function buildTopicAgentPromptPacks(
  bundle: ContentBundle,
  topic: Topic,
  track: TopicTrack,
  release?: Release
): AgentPromptPack[] {
  const packs: AgentPromptPack[] = [
    {
      stage: 'run-matrix',
      title: '多组合代跑与收录',
      skillName: 'pb-run-matrix',
      skillPath: 'skills/pb-run-matrix/SKILL.md',
      summary: '一键生成隔离运行包，用 agy / Cursor 多组合代跑并自动截 1440px/390px 图。',
      prompt: buildRunMatrixPrompt(bundle, topic, track),
    },
    {
      stage: 'add-run',
      title: '录入单份作品',
      skillName: 'pb-add-run',
      skillPath: 'skills/pb-add-run/SKILL.md',
      summary: '托管截图/视频/静态网页，并按需附加协作链路（pipeline）或方案取舍（tradeoffs）。',
      prompt: buildAddRunPrompt(bundle, topic, track, release),
    },
    {
      stage: 'judge-run',
      title: '独立评分 / 复盘',
      skillName: 'pb-judge-run',
      skillPath: 'skills/pb-judge-run/SKILL.md',
      summary: '按本题 P0 与维度新增独立评委打分集，或补写方案取舍与首屏总结。',
      prompt: buildJudgeRunPrompt(bundle, topic, track, release),
    },
    {
      stage: 'create-topic',
      title: '新建课题',
      skillName: 'pb-create-topic',
      skillPath: 'skills/pb-create-topic/SKILL.md',
      summary: '用自然语言让 Agent 交互式出题并自动通过校验脚本。',
      prompt: buildCreateTopicPrompt(bundle),
    },
    {
      stage: 'publish-prep',
      title: '脱敏与发布预检',
      skillName: 'pb-publish-prep',
      skillPath: 'skills/pb-publish-prep/SKILL.md',
      summary: '发布前自动跑白名单、主评分与 withheld/本地路径零泄露审计。',
      prompt: buildPublishPrepPrompt(bundle),
    },
  ];

  // 展示型课题没有提示词，代跑无从谈起；录入方案与取舍复盘仍然可用
  return isPresentationTrack(track) ? packs.filter((p) => p.stage !== 'run-matrix') : packs;
}

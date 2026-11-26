import { getTopicKindMeta, resolveTopicKind } from '../config/topicKinds';
import type { ContentBundle, Release, Topic, TopicKind, TopicTrack } from '../types/content';

export type AgentPromptStage = 'add-run' | 'judge-run' | 'create-topic' | 'publish-prep';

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

export function buildCreateTopicPrompt(
  bundle: ContentBundle,
  preferredKind?: TopicKind
): string {
  const ws = getWorkspaceHint(bundle);
  const existingIds = bundle.topics
    .filter((t) => !t.isDemo)
    .map((t) => t.id)
    .join(', ');
  const kindLine = preferredKind
    ? `- 期望课题形态：\`${preferredKind}\`（${getTopicKindMeta(preferredKind).label}）`
    : '- 课题形态：请先与我确认是 `benchmark`（模型横评）、`collaboration`（多模型协作）还是 `solutions`（多种解法）';

  return [
    '请你作为 PersonalBench 课题设计助手，帮我新建一道本地课题 JSON。',
    '',
    '## 参考规范（若在仓库内运行请先阅读）',
    '- Skill：`skills/pb-create-topic/SKILL.md`',
    '- Schema：`skills/_shared/schema.md`',
    '- 模板：`skills/_shared/templates/topic-*.json`',
    '',
    '## 当前上下文',
    `- 本地课题落盘目录：\`${ws}/topics/<topicId>.json\``,
    `- 已被占用的题号（请勿冲突）：${existingIds || '暂无'}`,
    kindLine,
    '',
    '## 执行要求',
    '1. 如果我给的课题描述还缺关键信息（形态、分档轴、P0 门槛或交付形式），先用最多 3 个简短问题向我确认。',
    '2. 若为 `benchmark` 横评，请给出一套 100 分公开评分维度（各维度 `max` 之和 = 100）；若为 `collaboration` / `solutions`，请在 `rankingRules` 明确「不设百分制排名」。',
    '3. 按规范写入 `<topicId>.json`（不要写入 `source`、`isDemo` 等内部字段），然后运行：',
    '   `node scripts/pb-validate.mjs`',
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
  const kind = resolveTopicKind(topic.kind);
  const kindMeta = getTopicKindMeta(topic.kind);
  const releaseFile = `${ws}/releases/${topic.id}-${track.id}.json`;
  const artifactRoot = `${ws}/artifacts/${topic.id}/<runId>/`;
  const existingRuns =
    release && release.runs.length > 0
      ? release.runs.map((r) => `\`${r.id}\` (${r.combo})`).join('、')
      : '尚无已录入条目';

  const kindTips =
    kind === 'collaboration'
      ? '- 本题为「多模型协作」课题：请重点填写 `pipeline[]`（每步的 `role`、`actor`、`handoff` 交接产物）、`approach`、`approachSummary` 与 `tradeoffs`（`pros`/`cons`/`bestFor`），`scoringSets` 与 `scores` 保持 `[]`。'
      : kind === 'solutions'
        ? '- 本题为「多种解法」课题：请重点填写 `approach`（技术路线短标签）、`approachSummary` 与 `tradeoffs`（`pros`/`cons`/`bestFor`），`scoringSets` 与 `scores` 保持 `[]`。'
        : '- 本题为「模型横评」课题：若尚未打分，`scores` 保持空数组 `[]`（严禁以 `0` 分占位）。';

  return [
    `请你帮我向 PersonalBench 课题 \`${topic.id}\`（${topic.title} · ${track.id} 档 · ${kindMeta.label}）录入一条新作品/交付结果。`,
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
    '## 作品与数据红线',
    '- 截图/视频/多帧图/可交互静态网页请复制到作品目录，JSON 内 `src` 写成 `/local-artifacts/' +
      `${topic.id}/<runId>/<file>` +
      '`（网页目录指向 `index.html`，类型为 `live-preview`）。',
    '- **A08 红线**：凡我未提供的 `model`、`harness`、`reasoningTier`、`runEnvironment`、`costUsd`、`timeImpl` 一律写 `null`，严禁猜测或写 `"未知"`。',
    '- **A12 红线**：若 `p0` 为 `FAIL`，必须填写 `statusReason` 或 `p0FailedItems`。',
    kindTips,
    '',
    '## 收尾校验',
    `写入后运行 \`node scripts/pb-validate.mjs --file ${releaseFile}\` 确保 0 错误。`,
    '',
    '本次要录入的作品/目录位置与说明如下：',
    '（在此贴入作品路径、截图位置或过程说明……）',
  ].join('\n');
}

export function buildJudgeRunPrompt(
  bundle: ContentBundle,
  topic: Topic,
  track: TopicTrack,
  release?: Release
): string {
  const ws = getWorkspaceHint(bundle);
  const kind = resolveTopicKind(topic.kind);
  const kindMeta = getTopicKindMeta(topic.kind);
  const releaseFile = `${ws}/releases/${topic.id}-${track.id}.json`;
  const dims = track.dimensions ?? topic.sharedDimensions ?? [];
  const p0List = [...(topic.sharedP0 ?? []), ...(track.p0 ?? [])];

  const rubricBlock =
    kind === 'benchmark' && dims.length > 0
      ? [
          '## 本题公开评分维度',
          ...dims.map((d) => `- \`${d.id}\` · ${d.label}（满分 ${d.max}）：${d.rule}`),
        ].join('\n')
      : '## 复盘维度\n- 本课题不强行打百分制总分，请聚焦各条目的核心思路差异、优缺点取舍（`tradeoffs`）与首屏总结（`shortConclusion`）。';

  const p0Block =
    p0List.length > 0
      ? ['## P0 一票否决门槛', ...p0List.map((p) => `- ${p}`)].join('\n')
      : '';

  const runList =
    release && release.runs.length > 0
      ? release.runs.map((r) => `- \`${r.id}\`：${r.combo}`).join('\n')
      : '- （请先读取目标 release 文件确认待评 runs）';

  return [
    `请你按 PersonalBench 规范，为课题 \`${topic.id}\`（${topic.title} · ${track.id} 档 · ${kindMeta.label}）补充独立评分或结构化复盘。`,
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
    '2. **A11 / A12**：未评审的作品直接省略评分条目（不要写 `0`）；凡判 `0` 分或 `p0: "FAIL"` 必须写明真实原因。',
    '3. **隐藏笔记隔离**：仅内部参考的评语须写成 `{ "text": "...", "withheld": true }`，不混入公开评语。',
    `4. 完成后运行 \`node scripts/pb-validate.mjs --file ${releaseFile}\` 确保 0 错误。`,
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

export function buildTopicAgentPromptPacks(
  bundle: ContentBundle,
  topic: Topic,
  track: TopicTrack,
  release?: Release
): AgentPromptPack[] {
  return [
    {
      stage: 'add-run',
      title: '录入新作品 / 结果',
      skillName: 'pb-add-run',
      skillPath: 'skills/pb-add-run/SKILL.md',
      summary: '让你的 Agent 托管截图/视频/静态网页，并按 A08/A12 红线增量写入本地结果 JSON。',
      prompt: buildAddRunPrompt(bundle, topic, track, release),
    },
    {
      stage: 'judge-run',
      title: '独立评分 / 复盘',
      skillName: 'pb-judge-run',
      skillPath: 'skills/pb-judge-run/SKILL.md',
      summary: '按本题 P0 与评分维度新增独立评委打分集，或补写协作链路与方案取舍评析。',
      prompt: buildJudgeRunPrompt(bundle, topic, track, release),
    },
    {
      stage: 'create-topic',
      title: '新建课题',
      skillName: 'pb-create-topic',
      skillPath: 'skills/pb-create-topic/SKILL.md',
      summary: '用自然语言让 Agent 交互式出题（支持横评 / 多模型协作 / 多种解法）并自动校验。',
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
}

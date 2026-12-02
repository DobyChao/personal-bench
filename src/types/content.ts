export interface MaterialItem {
  name: string;
  usage: string;
  note?: string;
}

export interface SelfEvalStep {
  title: string;
  detail: string;
}

export interface RubricSubItem {
  label: string;
  max: number;
  rule: string;
}

export interface RubricDimension {
  id: string;
  label: string;
  max: number;
  rule: string;
  subItems?: RubricSubItem[];
}

export interface TopicTrack {
  id: string;
  label: string;
  shortLabel?: string;
  budget?: string;
  description: string;
  promptNote?: string;
  /** 初始提示词。展示型课题（只陈述问题、呈现解决方案）省略它，不发提示词给受试。 */
  prompt?: string;
  p0?: string[];
  p1?: string[];
  dimensions?: RubricDimension[];
}

/** 省略或空数组时，该积木在所有分档显示。 */
export interface BriefBlockScope {
  tracks?: string[];
}

export interface CalloutBlock extends BriefBlockScope {
  type: 'callout';
  title?: string;
  tone?: 'note' | 'boundary' | 'rule';
  body: string;
}

export interface MediaPairItem {
  label: string;
  caption?: string;
  src?: string;
  kind?: 'image' | 'video';
  note?: string;
}

export interface MediaPairBlock extends BriefBlockScope {
  type: 'media-pair';
  title?: string;
  items: MediaPairItem[];
}

export interface TimelineBeat {
  at: string;
  label: string;
  note?: string;
}

export interface TimelineBeatsBlock extends BriefBlockScope {
  type: 'timeline-beats';
  title?: string;
  tolerance?: string;
  beats: TimelineBeat[];
}

export type BriefBlock = CalloutBlock | MediaPairBlock | TimelineBeatsBlock;

export interface PipelineStep {
  role: string;
  actor: string;
  handoff?: string;
}

export interface SolutionTradeoffs {
  pros?: string[];
  cons?: string[];
  bestFor?: string;
}

export interface TopicHighlight {
  label: string;
  detail?: string;
}

export interface TopicQuickSpec {
  format?: string;
  duration?: string;
  deliverable?: string;
}

export interface Topic {
  id: string;
  title: string;
  brief?: string;
  tagline?: string;
  highlights?: TopicHighlight[];
  quickSpec?: TopicQuickSpec;
  cover?: string;
  coverSvg?: string;
  subtitle?: string;
  version?: string;
  subject: string;
  trackAxis: string;
  summary: string;
  briefBlocks?: BriefBlock[];
  coreGoals: string[];
  rankingRules: string[];
  materials: MaterialItem[];
  selfEvalSteps: SelfEvalStep[];
  sharedP0?: string[];
  sharedP1?: string[];
  doNot: string[];
  sharedDimensions?: RubricDimension[];
  displayOnlyMetrics: string[];
  protocol: string[];
  undetermined?: string[];
  tracks: TopicTrack[];
  /** 仅本地工作台模式存在：区分来自公开内容仓还是本地工作区私有课题。 */
  source?: 'public' | 'local';
  /** 仅本地工作台模式存在：标记为内置结构演示课题（绝不进入公开构建与导出包）。 */
  isDemo?: boolean;
  /** 仅本地工作台模式存在：当前是否位于内容仓 publish.json 公开白名单内。 */
  inPublishWhitelist?: boolean;
}

export interface ScoringSet {
  id: string;
  judge: string;
  judgeKind?: string;
  standard: string;
  standardRef?: string;
  judgedAt?: string;
  judgeEnvironment?: string;
  primaryStatus?: string;
  notes?: string;
}

export interface ScoreDimensionResult {
  id: string;
  label: string;
  max: number;
  score: number;
  comment?: string;
  items?: ScoreDimensionResult[];
}

export interface RunScoreEntry {
  setId: string;
  total: number;
  rankInSet?: number;
  headline?: string;
  impression?: string;
  dimensions: ScoreDimensionResult[];
}

interface ArtifactNote {
  hasSampleData?: boolean;
  footnote?: string;
}

export interface ImageArtifact extends ArtifactNote {
  type: 'image';
  label: string;
  src: string;
  caption?: string;
}

export interface SequenceFrame {
  src: string;
  label: string;
  beat?: string;
  caption?: string;
}

export interface ImageSequenceArtifact extends ArtifactNote {
  type: 'image-sequence';
  label: string;
  frames: SequenceFrame[];
}

export interface VideoTimestamp {
  at: string;
  label: string;
}

export interface VideoArtifact extends ArtifactNote {
  type: 'video';
  label: string;
  src: string;
  poster?: string;
  caption?: string;
  timestamps?: VideoTimestamp[];
}

export interface CodeLogMetric {
  label: string;
  value: string;
  unit?: string;
}

export interface CodeLogArtifact extends ArtifactNote {
  type: 'code-log';
  label: string;
  command?: string;
  output?: string;
  metrics?: CodeLogMetric[];
}

export interface LinkArtifact extends ArtifactNote {
  type: 'link';
  label: string;
  src: string;
}

export interface LivePreviewArtifact extends ArtifactNote {
  type: 'live-preview';
  label: string;
  src: string;
  poster?: string;
  viewports?: Array<'desktop' | 'mobile'>;
  caption?: string;
}

export type RunArtifact =
  | ImageArtifact
  | ImageSequenceArtifact
  | VideoArtifact
  | CodeLogArtifact
  | LinkArtifact
  | LivePreviewArtifact;

export interface RunDisplayOnly {
  costUsd: number | string | null;
  timeImpl: string | null;
  /** 用户发出的消息条数；harness 内部工具循环不计入 */
  userRounds: number | null;
  /** agent 内部工具循环轮数（CLI 返回的 num_turns），仅作观测，与 userRounds 不是一回事 */
  agentTurns?: number | null;
  askedUser: boolean | null;
  note?: string;
}

export interface EvalRun {
  id: string;
  combo: string;
  harness: string | null;
  model: string | null;
  reasoningTier: string | null;
  runEnvironment: string | null;
  modelSourceNote?: string;
  p0: string | null;
  statusReason?: string | null;
  p0FailedItems: string[];
  failureTags: string[];
  displayOnly: RunDisplayOnly;
  rawProcessPublic: boolean;
  artifacts: RunArtifact[];
  scores: RunScoreEntry[];
  /** 可选：解法路线名称与核心思路（多解法/协作课题适用）。 */
  approach?: string;
  approachSummary?: string;
  /** 可选：方案优缺点与适用场景（不强行打百分制时用于对照分析）。 */
  tradeoffs?: SolutionTradeoffs;
  /** 可选：多模型 / 多角色协作链路步骤。 */
  pipeline?: PipelineStep[];
}

export interface Release {
  id: string;
  topicId: string;
  trackId: string;
  status: 'draft' | 'published';
  date: string;
  title: string;
  shortConclusion: string;
  primarySetId: string | null;
  rawProcessPublic: boolean;
  scoringSets: ScoringSet[];
  runs: EvalRun[];
  knownDiscrepancies?: string[];
}

export interface WorkbenchMeta {
  enabled: boolean;
  workspaceDir: string;
  exportDir: string;
  publicTopicIds: string[];
  localTopicIds: string[];
  publishTopics: string[];
}

export interface ContentBundle {
  preview: boolean;
  generatedAt: string;
  sourceLabel: string;
  topics: Topic[];
  releases: Release[];
  /** 仅本地开发/工作台模式存在；公开构建（pnpm run build）不包含此字段。 */
  workbench?: WorkbenchMeta;
}

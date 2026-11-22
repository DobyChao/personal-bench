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
  prompt: string;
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

export interface Topic {
  id: string;
  title: string;
  brief?: string;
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

export type RunArtifact =
  | ImageArtifact
  | ImageSequenceArtifact
  | VideoArtifact
  | CodeLogArtifact
  | LinkArtifact;

export interface RunDisplayOnly {
  costUsd: number | string | null;
  timeImpl: string | null;
  userRounds: number | null;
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

export interface ContentBundle {
  preview: boolean;
  generatedAt: string;
  sourceLabel: string;
  topics: Topic[];
  releases: Release[];
}

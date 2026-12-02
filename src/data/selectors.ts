import type {
  ContentBundle,
  EvalRun,
  Release,
  RubricDimension,
  RunScoreEntry,
  ScoringSet,
  Topic,
  TopicTrack,
} from '../types/content';

export function filterTopicsByQuery(topics: Topic[], query: string): Topic[] {
  const q = query.trim().toLowerCase();
  if (!q) return topics;
  return topics.filter(
    (t) =>
      t.id.toLowerCase().includes(q) ||
      t.title.toLowerCase().includes(q)
  );
}

export function resolveTrack(topic: Topic, trackId?: string, releases: Release[] = []): TopicTrack {
  if (trackId) {
    const exact = topic.tracks.find((t) => t.id.toLowerCase() === trackId.toLowerCase());
    if (exact) return exact;
  }
  // Prefer a track that has an active release if no trackId specified
  const trackWithRelease = topic.tracks.find((t) =>
    releases.some((r) => r.topicId === topic.id && r.trackId === t.id)
  );
  return trackWithRelease ?? topic.tracks[0];
}

export function getRubricDimensions(topic: Topic, track: TopicTrack): RubricDimension[] {
  return track.dimensions ?? topic.sharedDimensions ?? [];
}

export function getP0List(topic: Topic, track: TopicTrack): string[] {
  return track.p0 ?? topic.sharedP0 ?? [];
}

export function getP1List(topic: Topic, track: TopicTrack): string[] {
  return track.p1 ?? topic.sharedP1 ?? [];
}

/**
 * 展示型课题：分档没有提示词。它只陈述问题、呈现解决方案，不发提示词给受试，
 * 也不设门槛与百分制评分。按数据能力判定（有没有 prompt），不另加类型开关。
 */
export function isPresentationTrack(track?: TopicTrack | null): boolean {
  return !track || typeof track.prompt !== 'string' || track.prompt.trim() === '';
}

export function isPresentationTopic(topic?: Topic | null): boolean {
  const tracks = topic?.tracks ?? [];
  return tracks.length > 0 && tracks.every(isPresentationTrack);
}

export interface TopicModule {
  id: 'works' | 'scores' | 'guide';
  label: string;
}

/** 课题页的模块页签。展示型课题没有评测，模块换成「课题说明 / 解决方案」。 */
export function getTopicModules(track: TopicTrack): TopicModule[] {
  if (isPresentationTrack(track)) {
    return [
      { id: 'guide', label: '课题说明' },
      { id: 'works', label: '解决方案' },
    ];
  }
  return [
    { id: 'works', label: '作品展厅' },
    { id: 'scores', label: '评测与对比' },
    { id: 'guide', label: '课题与复现' },
  ];
}

/** 课题卡片与侧栏里的分档数量短标签；展示型课题不按档位组织。 */
export function getTrackCountLabel(topic: Topic): string {
  return isPresentationTopic(topic) ? '展示型' : `${topic.tracks.length} 档`;
}

/** 课题还没有任何结果时的状态短句。 */
export function getEmptyStatusText(topic: Topic): string {
  return isPresentationTopic(topic) ? '暂无解决方案' : '尚未发布结果';
}

export type GuideSectionId = 'guide-prompt' | 'guide-rubric' | 'guide-gates';

export interface GuideSectionItem {
  id: GuideSectionId;
  label: string;
}

/**
 * 「课题与复现」页的平铺分节目录，供左侧二级菜单与正文子标题共用，
 * 避免侧栏锚点与正文出现漏项或文案不一致。展示型课题无提示词/评分/门槛，返回空数组。
 */
export function getGuideSections(
  topic: Topic,
  track: TopicTrack
): GuideSectionItem[] {
  if (isPresentationTrack(track)) return [];

  const dimensions = getRubricDimensions(topic, track);
  const p0Items = getP0List(topic, track);
  const p1Items = getP1List(topic, track);
  const totalMax = dimensions.reduce((sum, d) => sum + d.max, 0);

  const sections: GuideSectionItem[] = [
    { id: 'guide-prompt', label: '初始提示词' },
  ];

  const hasRubricContent =
    dimensions.length > 0 ||
    topic.displayOnlyMetrics.length > 0 ||
    topic.rankingRules.length > 0 ||
    topic.protocol.length > 0;
  if (hasRubricContent) {
    sections.push({
      id: 'guide-rubric',
      label: dimensions.length > 0 ? `评分细则（${totalMax} 分）` : '评分与协议',
    });
  }

  const hasGatesContent =
    p0Items.length > 0 || p1Items.length > 0 || topic.doNot.length > 0;
  if (hasGatesContent) {
    sections.push({
      id: 'guide-gates',
      label: p0Items.length > 0 ? `门槛 P0 / P1（${p0Items.length}）` : '加分项与红线',
    });
  }

  return sections;
}

export function getReleaseForTrack(
  bundle: ContentBundle,
  topicId: string,
  trackId: string
): Release | undefined {
  return bundle.releases.find(
    (r) => r.topicId === topicId && r.trackId === trackId
  );
}

export function getTopicReleases(bundle: ContentBundle, topicId: string): Release[] {
  return bundle.releases.filter((r) => r.topicId === topicId);
}

/**
 * Resolves which scoring set is currently being viewed.
 * Never averages multiple scoring sets (design-memo #18, #19).
 */
export function resolveActiveScoringSet(
  release: Release | undefined,
  requestedSetId?: string
): {
  activeSet: ScoringSet | undefined;
  isPrimaryDesignated: boolean;
  isViewingPrimary: boolean;
} {
  if (!release || release.scoringSets.length === 0) {
    return {
      activeSet: undefined,
      isPrimaryDesignated: false,
      isViewingPrimary: false,
    };
  }

  const isPrimaryDesignated = Boolean(release.primarySetId);
  const primarySet = release.primarySetId
    ? release.scoringSets.find((s) => s.id === release.primarySetId)
    : undefined;

  if (requestedSetId) {
    const requested = release.scoringSets.find((s) => s.id === requestedSetId);
    if (requested) {
      return {
        activeSet: requested,
        isPrimaryDesignated,
        isViewingPrimary: isPrimaryDesignated && requested.id === release.primarySetId,
      };
    }
  }

  const fallback = primarySet ?? release.scoringSets[0];
  return {
    activeSet: fallback,
    isPrimaryDesignated,
    isViewingPrimary: isPrimaryDesignated && fallback.id === release.primarySetId,
  };
}

export function getRunScore(
  run: EvalRun,
  setId?: string
): RunScoreEntry | undefined {
  if (!setId) return run.scores[0];
  return run.scores.find((s) => s.setId === setId);
}

export interface RankedRunItem {
  run: EvalRun;
  officialRank: number;
  scoreEntry?: RunScoreEntry;
}

/**
 * Official ranking within a single track & single scoring set:
 * 1. P0 PASS before non-PASS
 * 2. Total score descending (ties share the same rank: #1, #1, #3)
 */
export function getRankedRuns(
  release: Release,
  scoringSetId?: string
): RankedRunItem[] {
  const sorted = [...release.runs].sort((a, b) => {
    const passA = a.p0 === 'PASS' ? 1 : 0;
    const passB = b.p0 === 'PASS' ? 1 : 0;
    if (passB !== passA) return passB - passA;
    const totalA = getRunScore(a, scoringSetId)?.total ?? -1;
    const totalB = getRunScore(b, scoringSetId)?.total ?? -1;
    return totalB - totalA;
  });

  let prevPass: number | null = null;
  let prevTotal: number | null = null;
  let currentRank = 1;

  return sorted.map((run, idx) => {
    const scoreEntry = getRunScore(run, scoringSetId);
    const passNum = run.p0 === 'PASS' ? 1 : 0;
    const totalNum = scoreEntry?.total ?? -1;

    if (idx === 0) {
      currentRank = 1;
    } else if (passNum !== prevPass || totalNum !== prevTotal) {
      currentRank = idx + 1;
    }

    prevPass = passNum;
    prevTotal = totalNum;

    return {
      run,
      officialRank: currentRank,
      scoreEntry,
    };
  });
}

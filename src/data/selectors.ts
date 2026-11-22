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

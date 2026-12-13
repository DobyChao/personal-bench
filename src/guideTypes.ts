type Criterion = {
  label: string
  max: number | null
  rule: string | null
}

type BriefBlock =
  | { type: 'callout'; title: string | null; body: string }
  | {
      type: 'timeline-beats'
      title: string | null
      tolerance: string | null
      beats: { at: string; label: string; note: string | null }[]
    }
  | {
      type: 'media-pair'
      title: string | null
      items: { label: string; caption: string | null; note: string | null }[]
    }

export type GuideData = {
  description: string | null
  budget: string | null
  promptNote: string | null
  automated: boolean
  coreGoals: string[]
  materials: { name: string; usage: string; note: string | null }[]
  selfEvalSteps: { title: string; detail: string }[]
  protocol: string[]
  doNot: string[]
  p1: string[]
  rankingRules: string[]
  displayOnlyMetrics: string[]
  dimensions: (Criterion & { subItems: Criterion[] })[]
  briefBlocks: BriefBlock[]
}

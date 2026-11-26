import type { TopicKind } from '../types/content';

export interface TopicKindMeta {
  id: TopicKind;
  label: string;
  shortLabel: string;
  description: string;
  worksLabel: string;
  analysisLabel: string;
  guideLabel: string;
  itemUnit: string;
  analysisFallbackBadge: string;
  galleryHint: string;
  jumpToAnalysisLabel: string;
  defaultSubject: string;
  defaultTrackAxis: string;
}

export const TOPIC_KINDS: Record<TopicKind, TopicKindMeta> = {
  benchmark: {
    id: 'benchmark',
    label: '模型横评',
    shortLabel: '横评',
    description: '同题同档条件下对比各模型 + Harness 组合的实际交付与独立评分。',
    worksLabel: '作品展厅',
    analysisLabel: '评分与比较',
    guideLabel: '规则与自测',
    itemUnit: '组',
    analysisFallbackBadge: '—',
    galleryHint: '点击任意作品查看详情、交互试玩及评委独立评价',
    jumpToAnalysisLabel: '进入评分与比较模块 →',
    defaultSubject: '模型 + Harness 组合',
    defaultTrackAxis: '单轮 S 档',
  },
  collaboration: {
    id: 'collaboration',
    label: '多模型协作',
    shortLabel: '协作',
    description: '呈现多个模型或 Agent 分工接力的协作链路，对比不同编排方式与单模型基线的差异。',
    worksLabel: '成果展厅',
    analysisLabel: '协作剖析',
    guideLabel: '课题与编排',
    itemUnit: '条链路',
    analysisFallbackBadge: '链路图',
    galleryHint: '点击任意成果查看多角色协作链路、交接产物与交互试玩',
    jumpToAnalysisLabel: '进入协作剖析与对比 →',
    defaultSubject: '多模型 / 多 Agent 协作链路',
    defaultTrackAxis: '协作编排模式',
  },
  solutions: {
    id: 'solutions',
    label: '多种解法',
    shortLabel: '解法集',
    description: '围绕同一工程或设计难题，收录多种不同技术路线与取舍分析，不强行打百分制排名。',
    worksLabel: '方案展厅',
    analysisLabel: '方案对照',
    guideLabel: '课题与背景',
    itemUnit: '种方案',
    analysisFallbackBadge: '取舍表',
    galleryHint: '点击任意方案查看实现思路、优缺点取舍与交互试玩',
    jumpToAnalysisLabel: '进入多方案取舍对照 →',
    defaultSubject: '同一课题的多种工程/设计解法',
    defaultTrackAxis: '技术路线对比',
  },
};

export function resolveTopicKind(kind?: TopicKind): TopicKind {
  if (kind === 'collaboration' || kind === 'solutions') return kind;
  return 'benchmark';
}

export function getTopicKindMeta(kind?: TopicKind): TopicKindMeta {
  return TOPIC_KINDS[resolveTopicKind(kind)];
}

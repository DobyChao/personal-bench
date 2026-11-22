import type { EvalRun, RunScoreEntry } from '../types/content';

export interface SubjectSwatch {
  name: string;
  solid: string;
  softBg: string;
  softBorder: string;
  text: string;
}

/**
 * Curated high-contrast Carbon editorial swatches assigned deterministically
 * to subject combinations without hardcoding specific model names.
 */
export const SUBJECT_PALETTE: SubjectSwatch[] = [
  {
    name: 'Deep Teal',
    solid: '#0F766E',
    softBg: '#ECFDF5',
    softBorder: '#99F6E4',
    text: '#115E59',
  },
  {
    name: 'Cobalt',
    solid: '#1E40AF',
    softBg: '#EFF4FF',
    softBorder: '#BFDBFE',
    text: '#1E3A8A',
  },
  {
    name: 'Ochre',
    solid: '#B45309',
    softBg: '#FFFBEB',
    softBorder: '#FDE68A',
    text: '#92400E',
  },
  {
    name: 'Plum',
    solid: '#6D28D9',
    softBg: '#F5F3FF',
    softBorder: '#DDD6FE',
    text: '#5B21B6',
  },
  {
    name: 'Crimson',
    solid: '#BE123C',
    softBg: '#FFF1F2',
    softBorder: '#FECDD3',
    text: '#9F1239',
  },
  {
    name: 'Forest',
    solid: '#15803D',
    softBg: '#F0FDF4',
    softBorder: '#BBF7D0',
    text: '#166534',
  },
  {
    name: 'Cerulean',
    solid: '#0369A1',
    softBg: '#F0F9FF',
    softBorder: '#BAE6FD',
    text: '#075985',
  },
  {
    name: 'Slate',
    solid: '#334155',
    softBg: '#F8FAFC',
    softBorder: '#CBD5E1',
    text: '#1E293B',
  },
];

export function getSubjectSwatch(key: string): SubjectSwatch {
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return SUBJECT_PALETTE[hash % SUBJECT_PALETTE.length];
}

export const MISSING_TEXT = '未记录';

export function formatRecorded(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') {
    return MISSING_TEXT;
  }
  return String(value);
}

/**
 * Cleanly formats a run's display title & subtitle without producing awkward
 * headlines like "Cursor · 模型未记录", while keeping missing model status
 * explicit in structured metadata / secondary text (A08).
 */
export function getRunIdentity(run: EvalRun): {
  primaryTitle: string;
  harnessLabel: string;
  modelLabel: string;
  reasoningLabel: string;
  comboCode: string;
} {
  const modelLabel = formatRecorded(run.model);
  const harnessLabel = formatRecorded(run.harness);
  const reasoningLabel = formatRecorded(run.reasoningTier);
  const primaryTitle = run.model ? run.model : run.combo;

  return {
    primaryTitle,
    harnessLabel,
    modelLabel,
    reasoningLabel,
    comboCode: run.combo,
  };
}

export function formatRunCompactLabel(run: EvalRun): string {
  const { comboCode, primaryTitle, harnessLabel } = getRunIdentity(run);
  if (!run.model || primaryTitle === comboCode) {
    return `${comboCode} · ${harnessLabel}（模型未记录）`;
  }
  return `${comboCode} · ${primaryTitle} (${harnessLabel})`;
}

/**
 * A12: Every 0-point or P0 non-PASS result must display a reason from real records
 * (or explicitly state "原因未记录" without fabricating).
 */
export function getZeroOrFailReason(
  run: EvalRun,
  scoreEntry?: RunScoreEntry
): string | null {
  const isP0Failed = Boolean(run.p0 && run.p0.toUpperCase() !== 'PASS');
  const isZeroTotal = scoreEntry?.total === 0;
  if (!isP0Failed && !isZeroTotal) return null;

  if (run.statusReason && run.statusReason.trim()) {
    return run.statusReason.trim();
  }
  if (run.p0FailedItems.length > 0) {
    return `P0 未通过：${run.p0FailedItems.join('；')}`;
  }
  if (run.failureTags.length > 0) {
    return run.failureTags.join('；');
  }
  return '原因未记录';
}

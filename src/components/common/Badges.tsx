import React from 'react';
import {
  formatRecorded,
  getRunIdentity,
  getSubjectSwatch,
} from '../../config/palette';
import type { EvalRun } from '../../types/content';

export const StatusBadge: React.FC<{
  status: string | null | undefined;
  size?: 'sm' | 'md';
}> = ({ status, size = 'sm' }) => {
  const display = formatRecorded(status);
  const upper = display.toUpperCase();
  const isPass = upper === 'PASS';
  const isFail = upper === 'FAIL';

  const style: React.CSSProperties = isPass
    ? {
        color: 'var(--pass-ink)',
        backgroundColor: 'var(--pass-bg)',
        borderColor: 'var(--pass-border)',
      }
    : isFail
      ? {
          color: 'var(--fail-ink)',
          backgroundColor: 'var(--fail-bg)',
          borderColor: 'var(--fail-border)',
        }
      : {
          color: '#57554e',
          backgroundColor: '#efeee9',
          borderColor: '#dcdad1',
        };

  return (
    <span
      style={style}
      className={`inline-flex items-center gap-1.5 rounded border font-mono-tabular font-semibold tracking-wide select-none shrink-0 ${
        size === 'sm' ? 'px-2 py-0.5 text-xs leading-4' : 'px-2.5 py-1 text-[13px]'
      }`}
    >
      <span
        className="h-1.5 w-1.5 rounded-full shrink-0"
        style={{
          backgroundColor: isPass
            ? 'var(--pass-ink)'
            : isFail
              ? 'var(--fail-ink)'
              : '#78756b',
        }}
      />
      {display}
    </span>
  );
};

export const RankBadge: React.FC<{ rank: number }> = ({ rank }) => {
  const isFirst = rank === 1;
  return (
    <span
      className={`inline-flex h-7 min-w-7 items-center justify-center rounded px-2 font-mono-tabular text-[13px] font-semibold shrink-0 ${
        isFirst
          ? 'bg-[#141413] text-white'
          : 'bg-[#efeee9] text-[#45443f] border border-[#dfddd4]'
      }`}
      title={`同档同标准内官方名次 #${rank}`}
    >
      #{rank}
    </span>
  );
};

export const ReleaseStateBadge: React.FC<{
  status?: 'draft' | 'published' | 'empty';
  primaryDesignated?: boolean;
  /** 空态文案；展示型课题写「暂无解决方案」 */
  emptyLabel?: string;
}> = ({ status = 'empty', primaryDesignated = false, emptyLabel = '尚未发布结果' }) => {
  if (status === 'published' && primaryDesignated) {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded border px-2.5 py-0.5 text-xs font-medium shrink-0"
        style={{
          borderColor: 'var(--pass-border)',
          backgroundColor: 'var(--pass-bg)',
          color: 'var(--pass-ink)',
        }}
      >
        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: 'var(--pass-ink)' }} />
        已发布结果
      </span>
    );
  }
  if (status === 'draft' || (status === 'published' && !primaryDesignated)) {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded border px-2.5 py-0.5 text-xs font-medium shrink-0"
        style={{
          borderColor: 'var(--draft-border)',
          backgroundColor: 'var(--draft-bg)',
          color: 'var(--draft-ink)',
        }}
      >
        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: 'var(--draft-ink)' }} />
        候选草稿 · 主评分待定
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded border px-2.5 py-0.5 text-xs font-medium shrink-0"
      style={{
        borderColor: 'var(--border-card)',
        backgroundColor: 'var(--bg-subtle)',
        color: 'var(--ink-secondary)',
      }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: 'var(--ink-muted)' }} />
      {emptyLabel}
    </span>
  );
};

export const SubjectIdentityChip: React.FC<{
  run: EvalRun;
  showSubline?: boolean;
}> = ({ run, showSubline = false }) => {
  const swatch = getSubjectSwatch(run.id);
  const { primaryTitle, harnessLabel, modelLabel, reasoningLabel, comboCode } =
    getRunIdentity(run);

  return (
    <div className="flex flex-col gap-1 min-w-0">
      <div className="flex items-center gap-2 flex-wrap">
        <span
          className="h-2.5 w-2.5 rounded-[3px] shrink-0"
          style={{ backgroundColor: swatch.solid }}
          aria-hidden="true"
        />
        <span className="font-semibold text-[15px] text-[#141413] tracking-tight break-words">
          {primaryTitle}
        </span>
        <span className="inline-flex items-center rounded bg-[#f0efe9] border border-[#dedcd3] px-2 py-0.5 text-xs font-medium text-[#45443f]">
          {harnessLabel}
        </span>
        {run.reasoningTier && (
          <span className="inline-flex items-center rounded bg-[#eff4ff] border border-[#bfdbfe] px-1.5 py-0.5 font-mono-tabular text-xs font-medium text-[#1e3a8a]">
            {reasoningLabel}
          </span>
        )}
        {!run.model && !showSubline && (
          <span className="text-xs text-[#78756b]">模型未记录</span>
        )}
      </div>

      {showSubline && (
        <div className="pl-4.5 text-xs text-[#66645d] flex items-center gap-1.5 flex-wrap">
          <span className="font-mono-tabular">{comboCode}</span>
          {!run.model && (
            <>
              <span className="text-[#c8c5ba]">·</span>
              <span>模型：{modelLabel}</span>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export const RuntimeMetadataGrid: React.FC<{
  run: EvalRun;
  columns?: 2 | 4;
}> = ({ run, columns = 4 }) => {
  const items = [
    { label: '模型', value: formatRecorded(run.model) },
    { label: 'Harness', value: formatRecorded(run.harness) },
    { label: '推理档', value: formatRecorded(run.reasoningTier) },
    { label: '运行环境', value: formatRecorded(run.runEnvironment) },
  ];

  return (
    <dl
      className={`grid gap-3 ${
        columns === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2'
      }`}
    >
      {items.map((item) => {
        const isMissing = item.value === '未记录';
        return (
          <div
            key={item.label}
            className="pb-card px-3.5 py-2.5 min-w-0"
          >
            <dt className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              {item.label}
            </dt>
            <dd
              className={`mt-1 text-[14.5px] break-words ${
                isMissing ? 'font-normal' : 'font-medium'
              }`}
              style={{ color: isMissing ? 'var(--ink-muted)' : 'var(--ink-primary)' }}
            >
              {item.value}
            </dd>
          </div>
        );
      })}
    </dl>
  );
};

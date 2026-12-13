import { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Check,
  Columns2,
  ListChecks,
  PencilLine,
  Scale,
  Workflow,
  X,
} from 'lucide-react'
import { link, type Open, type Review, type Task, type Work } from './types'
import './results.css'

type Props = {
  task: Task
  works: Work[]
  open: Open
  compare: (a: string, b: string) => void
}

// A pair of names identifies a scoring set. Ambiguous imports remain readable but unranked.
function rankedWorks(works: Work[], judge: string, standard: string) {
  const rows = works.map((work) => {
    const reviews = work.reviews.filter((r) => r.judge === judge && (r.standard ?? '') === standard)
    const score =
      judge && standard && work.kind !== 'reference' && work.status === 'PASS' && reviews.length === 1
        ? reviews[0].score
        : null
    return { work, reviews, score }
  })
  const scores = rows.flatMap(({ score }) => (score == null ? [] : [score])).sort((a, b) => b - a)
  const ranks = new Map<number, number>()
  if (scores.length > 1)
    scores.forEach((score, index) => {
      if (!ranks.has(score)) ranks.set(score, index + 1)
    })
  return rows
    .map((row) => ({ ...row, rank: row.score == null ? undefined : ranks.get(row.score) }))
    .sort((a, b) => (a.rank ?? rows.length + 1) - (b.rank ?? rows.length + 1))
}

// Changing the display order must not change the ranks or compare unlike scales.
function dimensionOrders(rows: ReturnType<typeof rankedWorks>) {
  const groups = new Map<string, { label: string; scores: Map<string, number> }>()
  for (const { work, reviews } of rows) {
    if (work.kind === 'reference' || work.status !== 'PASS' || reviews.length !== 1 || !reviews[0].standard)
      continue
    for (const { label, max, score } of reviews[0].dimensions ?? []) {
      if (score == null) continue
      const id = JSON.stringify([label, max])
      if (!groups.has(id)) groups.set(id, { label: label + '（满分 ' + max + '）', scores: new Map() })
      groups.get(id)!.scores.set(work.id, score)
    }
  }
  return [...groups].filter(([, group]) => new Set(group.scores.values()).size > 1)
}

function ReviewDetails({ review }: { review: Review }) {
  return (
    <div className="result-review">
      <div className="row">
        <b>{review.judge}</b>
        <small>{review.standard || '标准未记录'}</small>
        {__DESKTOP__ && <small>{review.public ? '可导出' : '私有'}</small>}
        <strong>{review.score == null ? '未评分' : review.score + ' / 100'}</strong>
      </div>
      {review.note && <p className={review.score === 0 ? 'bad' : ''}>{review.note}</p>}
      {review.dimensions?.map((d, index) => (
        <div key={index} className="result-dimension">
          <span>{d.label}</span>
          {d.score != null && <meter min={0} max={d.max} value={d.score} aria-label={d.label} />}
          <b>{d.score == null ? '未评分' : d.score + ' / ' + d.max}</b>
          {d.note && <small className={d.score === 0 ? 'bad' : ''}>{d.note}</small>}
        </div>
      ))}
    </div>
  )
}

function CheckSummary({ work: w }: { work: Work }) {
  const count = w.checks.length
  const passed = w.checks.filter((c) => c.pass).length
  return (
    <div className="result-checks">
      <span className={'tag ' + (w.status || '')}>
        {w.status === 'PASS'
          ? '验收通过'
          : w.status === 'FAIL'
            ? '验收失败'
            : count
              ? '待复核'
              : '验收未记录'}
      </span>
      {count > 0 && (
        <div>
          <small>
            {passed} / {count} 项通过
          </small>
          <div aria-hidden="true" className="result-strip">
            {w.checks.map((c, index) => (
              <i key={index} className={c.pass ? 'passed' : ''} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function Scoreboard({ task, works, open, compare }: Props) {
  const reviews = works.flatMap((w) => w.reviews)
  const judges = [...new Set(reviews.map((r) => r.judge))]
  const [choice, setChoice] = useState<{ judge: string; standard?: string }>()
  const [order, setOrder] = useState('')
  const [ascending, setAscending] = useState(false)
  const choose = (judge: string, standard?: string) => {
    setChoice({ judge, standard })
    setOrder('')
    setAscending(false)
  }
  const judge = choice && judges.includes(choice.judge) ? choice.judge : judges[0]
  const standards = [...new Set(reviews.filter((r) => r.judge === judge).map((r) => r.standard ?? ''))]
  const standard =
    choice?.standard != null && standards.includes(choice.standard) ? choice.standard : standards[0]
  const rows = rankedWorks(works, judge, standard)
  const dimensions = dimensionOrders(rows)
  const byDimension = dimensions.find(([id]) => id === order)?.[1]
  if (byDimension)
    rows.sort((a, b) => {
      const x = byDimension.scores.get(a.work.id)
      const y = byDimension.scores.get(b.work.id)
      if (x == null || y == null) return Number(x == null) - Number(y == null)
      return ascending ? x - y : y - x
    })
  const [picks, pick] = useState<string[]>([])
  const selected =
    works.length === 2 ? works.map((w) => w.id) : picks.filter((id) => works.some((w) => w.id === id))
  const references = works.filter((w) => w.kind === 'reference').length
  return (
    <section className="panel result-board">
      <div className="spread">
        <h3>
          作品结果 <small>{works.length} 件</small>
        </h3>
        {works.length >= 2 && (
          <button
            className="button solid tiny"
            disabled={selected.length !== 2}
            onClick={() => compare(selected[0], selected[1])}
          >
            <Columns2 />
            {works.length === 2 ? '对比作品' : '对比所选 ' + selected.length + ' / 2'}
          </button>
        )}
      </div>
      {references > 0 && <p>{references} 件参考实现仅供复现与对照，不计入模型成绩。</p>}
      {judge && (
        <div className="result-judges">
          <label>
            评委
            <select value={judge} onChange={(event) => choose(event.target.value)}>
              {judges.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            评分标准
            <select value={standard} onChange={(event) => choose(judge, event.target.value)}>
              {standards.map((name) => (
                <option key={name} value={name}>
                  {name || '未记录'}
                </option>
              ))}
            </select>
          </label>
          {dimensions.length > 0 && (
            <div className="row result-order">
              <label>
                显示顺序
                <select value={byDimension ? order : ''} onChange={(event) => setOrder(event.target.value)}>
                  <option value="">默认顺序</option>
                  {dimensions.map(([id, group]) => (
                    <option key={id} value={id}>
                      {group.label}
                    </option>
                  ))}
                </select>
              </label>
              {byDimension && (
                <button className="button tiny" onClick={() => setAscending(!ascending)}>
                  {ascending ? (
                    <>
                      <ArrowUp />
                      升序
                    </>
                  ) : (
                    <>
                      <ArrowDown />
                      降序
                    </>
                  )}
                </button>
              )}
            </div>
          )}
          <small>
            评委独立计分，不取平均值。
            {!standard
              ? '未记录评分标准，暂不排名。'
              : '同一标准下，至少两件非参考作品通过验收且各有一条含总分的评审时，按总分排名。同分并列。'}
            {byDimension && '按维度排序不影响总分名次。'}
          </small>
        </div>
      )}
      {rows.map(({ work: w, reviews: entries, rank }) => {
        const checked = selected.includes(w.id)
        return (
          <article className="result-row" key={w.id}>
            <div className="result-line">
              {works.length > 2 && (
                <input
                  type="checkbox"
                  aria-label={'选择对比 ' + w.label}
                  checked={checked}
                  disabled={!checked && selected.length === 2}
                  onChange={() => pick(checked ? selected.filter((id) => id !== w.id) : [...selected, w.id])}
                />
              )}
              <div className="result-work">
                <a href={link(task, w.id)}>
                  {w.label}
                  <ArrowUpRight />
                </a>
                <small>
                  {w.kind === 'reference'
                    ? '参考实现'
                    : '模型 ' + (w.model || '未记录') + ' · Harness ' + (w.harness || '未记录')}
                </small>
                {w.requested && <small>请求模型 {w.requested}（未经核实）</small>}
              </div>
              <CheckSummary work={w} />
              {judge && (
                <div className="result-rank">
                  {rank && <b>第 {rank} 名</b>}
                  <small>
                    {entries.length > 1
                      ? '多条评审'
                      : !entries.length
                        ? '本组未评审'
                        : entries[0].score == null
                          ? '未评分'
                          : entries[0].score + ' / 100'}
                  </small>
                </div>
              )}
              {__DESKTOP__ && w.phase && (
                <button className="button tiny" onClick={() => open({ name: 'review', id: w.id })}>
                  <PencilLine /> 写评审
                </button>
              )}
            </div>
            {w.reason && <p className="bad">{w.reason}</p>}
            {entries.map((entry, index) => (
              <ReviewDetails key={index} review={entry} />
            ))}
          </article>
        )
      })}
    </section>
  )
}

function Evidence({ works }: { works: Work[] }) {
  const [differences, showDifferences] = useState(false)
  // Use the union of checks, matching repeated labels by occurrence. A skipped check is unknown.
  const labels = new Map<string, string>()
  const columns = works.map((work) => {
    const occurrences = new Map<string, number>()
    const checks = new Map<string, boolean>()
    for (const { label, pass } of work.checks) {
      const count = (occurrences.get(label) ?? 0) + 1
      occurrences.set(label, count)
      const key = count + '/' + label
      labels.set(key, count === 1 ? label : label + '（第 ' + count + ' 次）')
      checks.set(key, pass)
    }
    return checks
  })
  const rows = [...labels].map(([key, label]) => ({ key, label, values: columns.map((c) => c.get(key)) }))
  const visible =
    differences && works.length > 1 ? rows.filter(({ values }) => new Set(values).size > 1) : rows
  return (
    <section className="panel result-evidence">
      <div className="spread">
        <h3>
          <ListChecks />
          验收证据
        </h3>
        {works.length > 1 && labels.size > 0 && (
          <label className="row">
            <input
              type="checkbox"
              checked={differences}
              onChange={(e) => showDifferences(e.target.checked)}
            />
            仅看差异
          </label>
        )}
      </div>
      {!rows.length ? (
        <p>逐项检查结果未记录。</p>
      ) : !visible.length ? (
        <p>各作品的逐项验收结果一致。</p>
      ) : (
        <div className="result-scroll" tabIndex={0} role="region" aria-label="逐项验收结果">
          <table>
            <thead>
              <tr>
                <th scope="col">检查项 · {visible.length}</th>
                {works.map((w) => (
                  <th key={w.id} scope="col">
                    {w.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map(({ key, label, values }) => (
                <tr key={key}>
                  <th scope="row">{label}</th>
                  {values.map((pass, i) => (
                    <td key={works[i].id}>
                      {pass == null ? (
                        <small>未记录</small>
                      ) : (
                        <span
                          className={pass ? 'PASS' : 'FAIL'}
                          role="img"
                          aria-label={pass ? '通过' : '未通过'}
                          title={pass ? '通过' : '未通过'}
                        >
                          {pass ? <Check /> : <X />}
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function Approaches({ works }: { works: Work[] }) {
  return (
    <section className="panel result-methods">
      <h3>
        <Workflow />
        方案与协作
      </h3>
      {works.map((w) => (
        <article key={w.id}>
          <h4>{w.label}</h4>
          <p>{w.approach || '方案未记录'}</p>
          {w.tradeoff && (
            <p>
              <b>取舍　</b>
              {w.tradeoff}
            </p>
          )}
          {w.stages.length > 0 && (
            <ol>
              {w.stages.map((stage, i) => (
                <li key={i}>
                  <b>{stage.role || '角色未记录'}</b> · {stage.actor || '执行者未记录'}
                  {stage.handoff && <p>{stage.handoff}</p>}
                </li>
              ))}
            </ol>
          )}
        </article>
      ))}
    </section>
  )
}

export function Results(props: Props) {
  const { task } = props
  if (!props.works.length)
    return (
      <div className="empty">
        <ListChecks />
        {__DESKTOP__ ? '本档暂无作品' : '本档暂无公开作品'}
      </div>
    )
  // Repeated runs commonly have exactly the same title. Keep the same identifier in every panel.
  const counts = new Map<string, number>()
  for (const { label } of props.works) counts.set(label, (counts.get(label) ?? 0) + 1)
  const works = props.works.map((w) => {
    if (counts.get(w.label) === 1) return w
    const id = /^[a-f\d]{8}-[a-f\d-]{27}$/i.test(w.id) ? w.id.slice(0, 8) : w.id
    return { ...w, label: w.label + ' · ' + id }
  })
  const hasReviews = works.some((w) => w.reviews.length > 0)
  const criteria = task.guide?.dimensions.length
    ? task.guide.dimensions
    : task.rubric.map((label) => ({ label, max: null }))
  return (
    <div className="pb-results">
      <Scoreboard key={task.key} {...props} works={works} />
      <div className="result-columns">
        <Evidence key={task.key} works={works} />
        <div className="stack">
          <Approaches works={works} />
          {(!hasReviews || criteria.length > 0) && (
            <section className="panel">
              <h3>
                <Scale />
                评审维度
              </h3>
              {!hasReviews && <p>{__DESKTOP__ ? '暂无评审。' : '暂无公开评审。'}</p>}
              {criteria.length > 0 && (
                <ol>
                  {criteria.map(({ label, max }, i) => (
                    <li key={i}>
                      {label}
                      {max != null && <small> · 满分 {max}</small>}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  )
}

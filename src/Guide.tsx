import { ClipboardList, FileBox, FileText, Footprints, ScanEye, SlidersHorizontal } from 'lucide-react'
import { Copy } from './Works'
import type { GuideData } from './guideTypes'
import type { Task } from './types'
import './guide.css'

function Notes({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null
  return (
    <div className="line">
      <h4>{title}</h4>
      <ul>
        {items.map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ul>
    </div>
  )
}

function Supplement({ block }: { block: GuideData['briefBlocks'][number] }) {
  return (
    <section className="line">
      <h4>{block.title || (block.type === 'timeline-beats' ? '时间线' : '补充说明')}</h4>
      {block.type === 'callout' && <p>{block.body}</p>}
      {block.type === 'timeline-beats' && (
        <>
          {block.tolerance && <p>{block.tolerance}</p>}
          {block.beats.map((beat, i) => (
            <p key={i}>
              <code>{beat.at}</code>　{beat.label}
              {beat.note && <small> · {beat.note}</small>}
            </p>
          ))}
        </>
      )}
      {block.type === 'media-pair' &&
        block.items.map((m, i) => (
          <p key={i}>
            <b>{m.label}</b>　{m.caption}
            {m.note && <small> {m.note}</small>}
          </p>
        ))}
    </section>
  )
}

function Reproduce({ task }: { task: Task }) {
  const g = task.guide
  return (
    <div className="guide-column">
      <section className="panel">
        <div className="spread">
          <h3 className="row">
            <FileText />
            {task.prompt ? '初始提示词' : '课题说明'}
          </h3>
          {task.prompt && <Copy body={task.prompt} label="复制提示词" />}
        </div>
        {g.description && <p>{g.description}</p>}
        <p className="guide-prompt">{task.prompt ?? task.summary}</p>
        {g.promptNote && <p>{g.promptNote}</p>}
        {task.prompt && (
          <>
            <div className="guide-file row">
              交付文件 <code>{task.file}</code>
            </div>
            <p className="guide-footnote">
              {__DESKTOP__
                ? '选择「运行评测」将提示词交给本地工具，已有交付文件可直接收录。'
                : '将原文交给待评测的模型与 Harness，在独立目录生成文件。可在 PersonalBench 客户端中收录并验收。'}
            </p>
          </>
        )}
        <Notes title="核心目标" items={g.coreGoals} />
        {g.briefBlocks.map((block, i) => (
          <Supplement block={block} key={i} />
        ))}
      </section>
      {!!g.materials.length && (
        <section className="panel">
          <h3 className="row">
            <FileBox />
            题目材料
          </h3>
          <div className="guide-materials">
            {g.materials.map((m, i) => (
              <div key={i}>
                <h4>{m.name}</h4>
                <p>{m.usage}</p>
                {m.note && <p className="guide-footnote">{m.note}</p>}
              </div>
            ))}
          </div>
        </section>
      )}
      {!!g.selfEvalSteps.length && (
        <section className="panel">
          <h3 className="row">
            <Footprints />
            复现步骤
          </h3>
          <ol className="guide-steps">
            {g.selfEvalSteps.map((step, i) => (
              <li key={i}>
                <h4>{step.title}</h4>
                <p>{step.detail}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  )
}

const colors = ['#d25d34', '#42695b', '#bf8c3d', '#506986', '#99587c', '#708743']
function Criteria({ task }: { task: Task }) {
  const g = task.guide
  const rows = g.dimensions
  const total = rows.reduce((sum, d) => sum + (d.max ?? 0), 0)
  const weighted = total > 0 && Number.isFinite(total) && rows.every((d) => d.max !== null)
  return (
    <section className="panel">
      <h3 className="row">
        <ScanEye />
        {rows.some((d) => d.max !== null) ? '评分量表' : '人工评审维度'}
      </h3>
      {weighted && (
        <div className="guide-distribution">
          <div className="spread">
            <span>维度权重</span>
            <b>合计 {Number(total.toPrecision(12))} 分</b>
          </div>
          <div className="guide-bar" aria-hidden="true">
            {rows.map((d, i) => (
              <span
                key={i}
                style={{
                  width: ((d.max ?? 0) / total) * 100 + '%',
                  backgroundColor: colors[i % colors.length],
                }}
              />
            ))}
          </div>
        </div>
      )}
      {rows.length ? (
        rows.map((d, i) => (
          <div className="guide-criterion" key={i}>
            <div className="spread">
              <h4>
                {weighted && <i aria-hidden="true" style={{ backgroundColor: colors[i % colors.length] }} />}
                {d.label}
              </h4>
              {d.max !== null && <small>上限 {d.max} 分</small>}
            </div>
            {d.rule && <p>{d.rule}</p>}
            {!!d.subItems.length && (
              <details>
                <summary>{d.subItems.length} 项细则</summary>
                <ul>
                  {d.subItems.map((s, j) => (
                    <li key={j}>
                      <b>{s.label}</b>
                      {s.max !== null && <small> · 上限 {s.max} 分</small>}
                      {s.rule && <p>{s.rule}</p>}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        ))
      ) : task.rubric.length ? (
        <ul>
          {task.rubric.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      ) : (
        <p>未记录</p>
      )}
      <Notes title="排名规则" items={g.rankingRules} />
      <Notes title="仅作展示的指标" items={g.displayOnlyMetrics} />
      <p className="line guide-footnote">各评委独立记录，不自动平均。零分与未通过的硬门槛须注明原因。</p>
    </section>
  )
}

export function Guide({ task }: { task: Task }) {
  const g = task.guide
  const showGates = !!(task.prompt || task.gates.length || g.p1.length)
  const showCriteria = !!(
    task.prompt ||
    task.rubric.length ||
    g.dimensions.length ||
    g.rankingRules.length ||
    g.displayOnlyMetrics.length
  )
  const showProtocol = !!(g.budget || g.protocol.length || g.doNot.length)
  const showSide = showGates || showCriteria || showProtocol
  return (
    <div className="topic-guide">
      <Reproduce task={task} />
      {showSide && (
        <div className="guide-column">
          {showGates && (
            <section className="panel">
              <h3 className="row">
                <ClipboardList />
                {g.automated ? '自动验收' : '验收条件'}
              </h3>
              {task.gates.length ? (
                <ol>
                  {task.gates.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ol>
              ) : (
                <p>未记录</p>
              )}
              <Notes title="进阶要求 · P1" items={g.p1} />
            </section>
          )}
          {showCriteria && <Criteria task={task} />}
          {showProtocol && (
            <section className="panel">
              <h3 className="row">
                <SlidersHorizontal />
                评测协议
              </h3>
              {g.budget && (
                <p>
                  <b>预算</b>　{g.budget}
                </p>
              )}
              {g.protocol.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
              <Notes title="限制条件" items={g.doNot} />
            </section>
          )}
        </div>
      )}
    </div>
  )
}

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  Activity,
  ArrowRight,
  Check,
  CircleAlert,
  Download,
  FolderOpen,
  LockKeyhole,
  Play,
  Plus,
  RefreshCw,
  Settings2,
  Square,
  Terminal,
  Trash2,
  X,
} from 'lucide-react'
import {
  active,
  go,
  kinds,
  link,
  message,
  phaseNames,
  workId,
  type Kind,
  type Library,
  type Open,
  type Popup,
  type Run,
  type Work,
} from './types'
import { MediaPicker } from './Media'
import type { Media } from './mediaTypes'
import { tag } from './Works'

type Props = { lib: Library; open: Open; popup: Popup; reload: () => Promise<void> }
type FormProps = Props & { run: (fn: () => Promise<void>) => void; busy: boolean }
const call = <T = void,>(name: string, payload?: unknown) => window.pb.request<T>(name, payload)
const labels = {
  create: '新建课题',
  submit: '收录作品',
  run: '运行评测',
  log: '运行详情',
  review: '独立评审',
  export: '导出公开站点',
}
const when = (r: Run) => new Date(r.at).toLocaleString('zh-CN', { hour12: false })
const done = (r: Work) => r.phase === 'PASS' || r.phase === 'FAIL' || r.phase === 'REVIEW'
const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim()
const lines = (form: FormData, key: string) =>
  text(form, key)
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
const field = (key: string, hint: string, required = true, rows = 0) => (
  <label>
    {hint}
    {rows ? (
      <textarea name={key} required={required} rows={rows} />
    ) : (
      <input name={key} required={required} />
    )}
  </label>
)
function Submit({ children, busy, disabled }: { children: ReactNode; busy: boolean; disabled?: boolean }) {
  return (
    <div className="formActions">
      <button type="submit" className="button solid" disabled={busy || disabled}>
        {busy ? '正在处理…' : children}
      </button>
    </div>
  )
}
export function Dialogs(props: Props) {
  const { popup, open, lib } = props
  const modal = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState('')
  const [busy, pending] = useState(false)
  useEffect(() => {
    modal.current?.showModal()
  }, [])
  const run = async (fn: () => Promise<void>) => {
    setError('')
    pending(true)
    try {
      await fn()
    } catch (e) {
      setError(message(e))
    } finally {
      pending(false)
    }
  }
  const Content = {
    create: Create,
    submit: SubmitWork,
    review: Judge,
    export: Export,
    log: Log,
    run: Start,
  }[popup.name]
  const task = lib.tasks.find((t) => t.key === popup.key)
  return (
    <dialog ref={modal} onCancel={() => open(null)} aria-label={labels[popup.name]}>
      <div className="spread modalHeader">
        <h2>{labels[popup.name]}</h2>
        <button aria-label="关闭" className="icon" onClick={() => open(null)}>
          <X />
        </button>
      </div>
      <div className="modalBody">
        {task && (
          <div className="sub">
            <code>{task.id}</code> · {task.title} · {task.file}
          </div>
        )}
        <Content {...props} run={run} busy={busy} />
      </div>
      {error && (
        <div className="notice error" role="alert">
          <CircleAlert />
          {error}
        </div>
      )}
    </dialog>
  )
}

function Create({ open, run, reload, busy }: FormProps) {
  const [kind, setKind] = useState<Kind>('web')
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const required = lines(data, 'required')
    run(async () => {
      const key = await call<string>('task', {
        kind,
        id: text(data, 'id'),
        title: text(data, 'title'),
        summary: text(data, 'summary'),
        prompt: text(data, 'prompt'),
        file: text(data, 'file'),
        required,
        rubric: lines(data, 'rubric'),
        gates: [
          '正确交付非空文件',
          ...(kind === 'web' ? ['双视口可读、无脚本错误'] : []),
          ...required.map((x) => '文件包含 ' + x),
        ],
      })
      await reload()
      open(null)
      go('#/topics/' + key)
    })
  }
  return (
    <form onSubmit={save}>
      <div className="fields">
        <label>
          编号
          <input name="id" placeholder="BYOT01" pattern="[A-Za-z0-9_\-]{1,64}" required />
        </label>
        <label>
          交付类型
          <select value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
            {Object.entries(kinds).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>
      {field('title', '课题名称')}
      {field('summary', '一句话简介')}
      <label>
        交付文件名
        <input
          name="file"
          required
          key={kind}
          defaultValue={
            {
              web: 'index.html',
              code: 'solution.js',
              service: 'handler.js',
              data: 'report.json',
              plan: 'review.md',
            }[kind]
          }
        />
      </label>
      {field('prompt', '发给模型的完整提示词（注明文件名）', true, 4)}
      {field('required', '文件必须包含的文本（可选，每行一项）', false, 2)}
      {field('rubric', '人工评审维度（可选，每行一项）', false, 2)}
      <p>本地保存。自动检查文件、JSON 语法或网页双视口及指定文本，业务正确性留给人工评审。</p>
      <Submit busy={busy}>
        <Plus />
        保存到本地
      </Submit>
    </form>
  )
}

export function Workspace({ lib, open, reload }: Omit<Props, 'popup'>) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function run(fn: () => Promise<void>) {
    setError('')
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }
  const source = (action: string) =>
    run(async () => {
      if (await call<boolean>('source', action)) {
        await reload()
        open(null)
        go('#/')
      }
    })

  return (
    <div className="page">
      <div className="spread title">
        <div>
          <h1>工作区管理</h1>
          <p>查看本机工具与内容来源，决定哪些内容可以导出。</p>
        </div>
        <button className="button" disabled={busy} onClick={reload}>
          <RefreshCw />
          刷新检测
        </button>
      </div>
      {error && (
        <div className="notice error" role="alert">
          {error}
        </div>
      )}
      <div className="admin">
        <fieldset className="stack panel" disabled={busy}>
          <div>
            <h3>本地存储</h3>
            <p className="path">{lib.home}</p>
          </div>
          <div className="row">
            <button className="button" onClick={() => run(() => call('folder'))}>
              <FolderOpen />
              打开工作区
            </button>
          </div>
          <div className="line">
            <h3>外挂内容仓</h3>
            <p className="path">{lib.contentDir ?? '当前使用内置题库'}</p>
            <p>
              选择含 data/topics.json 的文件夹。同名题目覆盖内置题，运行记录按内容仓隔离。公开范围由
              publish.json 限制。
            </p>
          </div>
          <div className="row">
            <button className="button" onClick={() => source('pick')}>
              <FolderOpen />
              选择内容仓
            </button>
            {lib.contentDir && (
              <button className="button" onClick={() => source('reset')}>
                切回内置
              </button>
            )}
          </div>

          <div className="line">
            <h3>公开站点</h3>
            <p>
              当前题库有 {lib.tasks.filter((t) => t.eligible).length}{' '}
              个可选分档。工作区路径、日志和私有评审仅保存在本地。
            </p>
            <button className="button" onClick={() => open({ name: 'export' })}>
              <Download />
              选择导出内容
            </button>
          </div>
        </fieldset>
        <section className="panel stack">
          <div>
            <h3>本机 CLI</h3>
            <p>仅检测 PATH 中的可执行文件，登录状态与模型可用性由各 CLI 决定。</p>
          </div>
          {Object.entries(lib.tools).map(([k, v]) => (
            <div className="spread" key={k}>
              <b>{k}</b>
              <code className="path">{v || '未检测到'}</code>
            </div>
          ))}
          <p>PersonalBench 1.0 · Bring Your Own Task</p>
        </section>
      </div>
    </div>
  )
}
function SubmitWork({ popup, run, open, busy }: FormProps) {
  const [body, setBody] = useState('')
  const [attach, setAttach] = useState(false)
  const [media, setMedia] = useState<Media | null>(null)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget)
        run(async () => {
          const ids = await call<string[]>('submit', {
            key: popup.key,
            body: attach ? '' : body,
            media: attach ? media : null,
            label: text(f, 'label'),
            model: text(f, 'model'),
            harness: text(f, 'harness'),
            approach: text(f, 'approach'),
            tradeoff: text(f, 'tradeoff'),
          })
          open({ name: 'log', ids })
        })
      }}
    >
      {field('label', '作品名称')}
      <div className="fields">
        {field('model', '模型（选填）', false)}
        {field('harness', 'Harness（选填）', false)}
      </div>
      {field('approach', '方案思路（选填）', false)}
      {field('tradeoff', '取舍（选填）', false)}
      <div className="switch submitSwitch">
        <button type="button" aria-pressed={!attach} onClick={() => setAttach(false)}>
          交付文件
        </button>
        <button type="button" aria-pressed={attach} onClick={() => setAttach(true)}>
          图片、图序或视频
        </button>
      </div>
      {attach ? (
        <MediaPicker value={media} onChange={setMedia} />
      ) : (
        <>
          <label>
            选取本地文件或在下方粘贴正文
            <input
              type="file"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file)
                  run(async () => {
                    if (file.size > 524288) throw Error('文件上限为 512 KiB')
                    setBody(await file.text())
                  })
              }}
            />
          </label>
          <textarea
            className="mono"
            aria-label="交付正文"
            required
            rows={7}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        </>
      )}
      <Submit busy={busy} disabled={attach && !media}>
        收录并验收 <ArrowRight />
      </Submit>
    </form>
  )
}
function Judge({ lib, popup, open, reload, run, busy }: FormProps) {
  const w = lib.works.find((x) => x.id === popup.id && x.phase)!
  const [judge, type] = useState('')
  const [standard, setStandard] = useState('')
  const current = w.reviews.find((r) => r.judge === judge.trim() && (r.standard ?? '') === standard.trim())
  const task = lib.tasks.find((t) => t.key === w.key)!
  const criteria = task.guide.dimensions.length
    ? task.guide.dimensions
    : task.rubric.map((label) => ({ label, max: null }))
  const choices = [
    ...new Map([...criteria, ...(current?.dimensions ?? [])].map((d) => [d.label, d])).values(),
  ]
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget)
        const score = text(f, 'score')
        run(async () => {
          await call('review', {
            id: w.id,
            judge,
            score: score === '' ? null : Number(score),
            standard: text(f, 'standard'),
            note: text(f, 'note'),
            public: f.has('public'),
            dimensions: choices.flatMap(({ label }, i) => {
              const value = text(f, 'mark-' + i),
                note = text(f, 'detail-' + i)
              if (value === '' && !note) return []
              return [
                {
                  label,
                  score: value === '' ? null : Number(value),
                  max: Number(text(f, 'scale-' + i)),
                  note,
                },
              ]
            }),
          })
          await reload()
          open(null)
        })
      }}
    >
      <h3>{w.label}</h3>
      {w.kind === 'reference' && <div className="notice">本次评审仅针对参考实现，不计作模型成绩。</div>}

      <div className="fields">
        <label>
          评委名称
          <input
            required
            list="judges"
            value={judge}
            onChange={(e) => {
              type(e.target.value)
              const match = w.reviews.find((r) => r.judge === e.target.value.trim())
              setStandard(match?.standard ?? '')
            }}
          />
        </label>
        <datalist id="judges">
          {[...new Set(w.reviews.map((r) => r.judge))].map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        <label>
          评分标准
          <input
            name="standard"
            list="standards"
            required
            pattern=".*\S.*"
            value={standard}
            onChange={(e) => setStandard(e.target.value)}
          />
        </label>
        <datalist id="standards">
          {w.reviews
            .filter((r) => r.judge === judge.trim() && r.standard)
            .map((r) => (
              <option key={r.standard} value={r.standard} />
            ))}
        </datalist>
      </div>
      <div className="stack" key={current ? JSON.stringify([current.judge, current.standard]) : ''}>
        <div>
          <label>
            分数（可留空）
            <input
              name="score"
              type="number"
              min="0"
              max="100"
              step="any"
              defaultValue={current?.score ?? ''}
            />
          </label>
        </div>

        {!!choices.length && (
          <details className="criteria">
            <summary>分项评审 · {choices.length} 个维度（选填）</summary>
            <p>每项可指定满分，零分请写明该项原因。总分单独记录。</p>
            {choices.map(({ label, max }, i) => {
              const d = current?.dimensions?.find((x) => x.label === label)
              return (
                <div className="measure" key={label}>
                  <b>{label}</b>
                  <label>
                    得分
                    <input
                      type="number"
                      name={'mark-' + i}
                      min="0"
                      step="any"
                      defaultValue={d?.score ?? ''}
                    />
                  </label>
                  <label>
                    满分
                    <input
                      type="number"
                      name={'scale-' + i}
                      min="0"
                      step="any"
                      defaultValue={d?.max ?? max ?? 100}
                    />
                  </label>
                  <input
                    aria-label={label + ' · 说明'}
                    name={'detail-' + i}
                    placeholder="分项说明"
                    defaultValue={d?.note ?? ''}
                  />
                </div>
              )
            })}
          </details>
        )}
        <label>
          评语（零分必填原因）
          <textarea rows={5} name="note" defaultValue={current?.note ?? ''} />
        </label>
        <label className="option">
          <input name="public" type="checkbox" defaultChecked={!!current?.public} />
          允许随这件作品导出本条评审
        </label>
      </div>
      <p>{current ? '将更新这位评委在当前标准下的原评审。' : '每位评委、每套标准单独记录，不自动求均值。'}</p>
      <Submit busy={busy}>{current ? '更新评审' : '保存评审'}</Submit>
    </form>
  )
}
type Profile = {
  adapter: string
  variant?: number
  model?: string
  bin?: string
  args?: string
  capture?: boolean
}
function Start({ lib, popup, run, open, busy }: FormProps) {
  const task = lib.tasks.find((t) => t.key === popup.key)!
  const samples = lib.works.filter(
    (w) => w.key === task.key && w.kind === 'reference' && !w.phase && task.source === 'builtin',
  )
  const initial: Profile = samples.length
    ? { adapter: 'reference', variant: 0 }
    : { adapter: Object.keys(lib.tools).find((k) => lib.tools[k]) ?? 'custom' }
  const [profiles, set] = useState([initial])
  const [mode, change] = useState('matrix')
  const [timeout, limit] = useState('420')
  const restore = () =>
    run(async () => {
      const prev = await call<{ profiles: Profile[]; mode: string; timeout: number }>('previous', task.key)
      if (!prev) throw Error('没有可复用的设置')
      set(prev.profiles.map((p) => (p.adapter === 'custom' ? { ...p, args: JSON.stringify(p.args) } : p)))
      change(prev.mode)
      limit(String(prev.timeout))
    })
  const patch = (i: number, p: Profile) => set((prev) => prev.map((old, n) => (n === i ? p : old)))
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget)
        run(async () => {
          const request = profiles.map((p) =>
            p.adapter === 'custom' ? { ...p, args: JSON.parse(p.args || '[]') } : p,
          )
          const ids = await call<string[]>('start', {
            key: task.key,
            profiles: request,
            mode,
            timeout: Number(text(f, 'timeout')),
          })
          open({ name: 'log', ids })
        })
      }}
    >
      {lib.history.some((r) => r.key === task.key && r.kind !== 'submission') && (
        <button type="button" className="text" onClick={restore}>
          <RefreshCw />
          载入上次运行设置
        </button>
      )}
      <div className="fields">
        <label>
          运行方式
          <select value={mode} onChange={(e) => change(e.target.value)}>
            <option value="matrix">独立运行 · 最多并行 2 组</option>
            <option value="relay">串行接力 · 共享作品目录</option>
          </select>
        </label>
        <label>
          每步限时（秒）
          <input
            name="timeout"
            type="number"
            value={timeout}
            onChange={(e) => limit(e.target.value)}
            min={1}
            max={7200}
            required
          />
        </label>
      </div>
      {profiles.map((p, i) => (
        <div className="profile" key={i}>
          <div className="spread">
            <b>
              {mode === 'matrix' ? '组合' : '步骤'} {i + 1}
            </b>
            {profiles.length > 1 && (
              <button
                type="button"
                aria-label="移除组合"
                onClick={() => set(profiles.filter((_, n) => n !== i))}
              >
                <Trash2 />
              </button>
            )}
          </div>
          <label>
            运行器
            <select
              value={p.adapter === 'reference' ? 'ref' + p.variant : p.adapter}
              onChange={(e) => {
                const v = e.target.value
                patch(
                  i,
                  v.startsWith('ref')
                    ? { adapter: 'reference', variant: Number(v.slice(3)) }
                    : { adapter: v },
                )
              }}
            >
              {samples.map((w, n) => (
                <option key={n} value={'ref' + n}>
                  参考实现 · {w.label}（离线）
                </option>
              ))}
              {Object.entries(lib.tools).map(([k, v]) => (
                <option value={k} key={k} disabled={!v}>
                  {k} CLI {v ? '' : '· 未检测到'}
                </option>
              ))}
              <option value="custom">自定义 CLI</option>
            </select>
          </label>
          {p.adapter !== 'reference' && (
            <label>
              请求模型
              <input
                required={p.adapter === 'ollama'}
                placeholder="留空使用 CLI 默认值"
                value={p.model ?? ''}
                onChange={(e) => patch(i, { ...p, model: e.target.value })}
              />
            </label>
          )}
          {p.adapter === 'custom' && (
            <>
              <label>
                可执行文件绝对路径
                <div className="row">
                  <input
                    required
                    value={p.bin || ''}
                    onChange={(e) => patch(i, { ...p, bin: e.target.value })}
                  />
                  <button
                    type="button"
                    aria-label="选择程序"
                    className="button"
                    onClick={() =>
                      run(async () => {
                        const bin = await call<string>('binary')
                        if (bin) patch(i, { ...p, bin })
                      })
                    }
                  >
                    <FolderOpen />
                  </button>
                </div>
              </label>
              <label>
                参数 · JSON 数组
                <input
                  className="mono"
                  placeholder={'["--model","{model}","{promptFile}"]'}
                  value={p.args ?? ''}
                  onChange={(e) => patch(i, { ...p, args: e.target.value })}
                />
              </label>
              <small>
                {'变量 {promptFile}、{model}、{workDir}、{output}。默认由程序在当前目录写入交付文件。'}
              </small>
              <label className="option">
                <input
                  type="checkbox"
                  checked={!!p.capture}
                  onChange={(e) => patch(i, { ...p, capture: e.target.checked })}
                />
                将标准输出直接保存为交付文件
              </label>
            </>
          )}
        </div>
      ))}
      {profiles.length < 8 && (
        <button
          type="button"
          className="button"
          onClick={() =>
            set([
              ...profiles,
              samples[profiles.length] ? { adapter: 'reference', variant: profiles.length } : initial,
            ])
          }
        >
          <Plus />
          添加{mode === 'matrix' ? '组合' : '步骤'}
        </button>
      )}
      {profiles.every((p) => p.adapter === 'reference') ? (
        <div className="notice">
          <Terminal />
          在本机复跑参考实现并验收，不调用模型。
        </div>
      ) : (
        <div className="notice">
          <CircleAlert />
          只运行可信 CLI。它拥有本机账户权限，可能向模型服务发送题面、交付物并产生费用。请勿在参数中填写密钥。
        </div>
      )}
      <Submit busy={busy}>
        <Play />
        开始运行
      </Submit>
    </form>
  )
}

function Log({ popup, lib, run, open, reload }: FormProps) {
  const ids = popup.ids ?? [popup.id!]
  const [id, select] = useState(ids[0])
  const [detail, set] = useState<Run>()
  const output = useRef<HTMLPreElement>(null)
  useEffect(() => {
    let live = true
    const update = () =>
      call<Run>('inspect', id).then((r) => {
        if (live) set(r)
      })
    void update()
    const off = window.pb.subscribe((e) => {
      if (e.id === id && e.entry) set((r) => (r ? { ...r, log: ((r.log ?? '') + e.entry).slice(-24000) } : r))
      if (e.run?.id === id) void update()
    })
    return () => {
      live = false
      off()
    }
  }, [id])
  useEffect(() => {
    if (output.current) output.current.scrollTop = output.current.scrollHeight
  }, [detail?.log])
  if (!detail || detail.id !== id) return <p>正在加载记录…</p>
  const task = lib.tasks.find((t) => t.key === detail.key)!
  return (
    <div className="stack">
      {ids.length > 1 && (
        <div className="picks">
          {ids.map((key, i) => {
            const r = lib.history.find((x) => x.id === key)
            return (
              <button key={key} className={key === id ? 'selected' : ''} onClick={() => select(key)}>
                组合 {i + 1} {r && phaseNames[r.phase]}
              </button>
            )
          })}
        </div>
      )}
      <div className="spread">
        <h3>{detail.label}</h3>
        <span className={'tag ' + detail.phase}>{phaseNames[detail.phase]}</span>
      </div>
      <small>
        {task.title} · {when(detail)} · {tag(detail)}
      </small>
      <pre className="log" ref={output}>
        {detail.log || '等待运行…'}
      </pre>
      {detail.error && <p className="bad">{detail.error}</p>}
      {detail.sha && <code className="path">SHA-256　{detail.sha}</code>}
      <div className="spread">
        <small>日志仅本机可见，窗口保留最近 24,000 个字符。</small>
        {active(detail) ? (
          <button className="button" onClick={() => run(() => call('cancel', id))}>
            <Square />
            取消运行
          </button>
        ) : done(detail) && detail.body ? (
          <button
            className="button solid"
            onClick={() =>
              run(async () => {
                await reload()
                open(null)
                go(link(task, id))
              })
            }
          >
            查看作品 <ArrowRight />
          </button>
        ) : (
          <button className="button" onClick={() => open({ name: 'run', key: task.key })}>
            重新配置
          </button>
        )}
      </div>
    </div>
  )
}
function Export({ lib, busy, run }: FormProps) {
  const [tasks, select] = useState(
    lib.tasks
      .filter((t) => t.eligible && t.source === (lib.contentDir ? 'external' : 'builtin'))
      .map((t) => t.key),
  )
  const [works, include] = useState(
    lib.works.filter((w) => w.eligible && tasks.includes(w.key) && !w.phase).map(workId),
  )
  const [result, finish] = useState<{ dir: string; tasks: number; works: number }>()
  const toggle = (values: string[], key: string) =>
    values.includes(key) ? values.filter((v) => v !== key) : [...values, key]
  if (result)
    return (
      <div className="stack">
        <h3>
          <Check /> 已导出 {result.tasks} 道课题、{result.works} 件作品
        </h3>
        <p className="path">{result.dir}</p>
        <p>打开 index.html 检查，或将此文件夹内容放到静态托管服务。未上传任何内容。</p>
        <button className="button solid" onClick={() => run(() => call('folder', 'export'))}>
          <FolderOpen />
          打开导出目录
        </button>
      </div>
    )
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        run(async () => finish(await call('export', { tasks, works })))
      }}
    >
      <div className="notice">
        <LockKeyhole />
        只导出勾选的题面、作品正文与获准公开的评审。日志和本机配置始终留在本地。请检查自由文本及媒体是否含私密内容。
      </div>
      {lib.works.some((w) => w.media?.type === 'video' && works.includes(workId(w))) && (
        <div className="notice error">视频包含原始音轨及元数据，请确认已脱敏。</div>
      )}
      <div className="spread">
        <small>
          将公开{' '}
          {lib.works
            .filter((w) => works.includes(workId(w)))
            .reduce((n, w) => n + w.reviews.filter((r) => r.public).length, 0)}{' '}
          条评审
        </small>
        <button
          className="text"
          type="button"
          onClick={() => {
            select([])
            include([])
          }}
        >
          清空选择
        </button>
      </div>
      <div className="selection">
        {lib.tasks.map((t) => (
          <div key={t.key}>
            <label className="option">
              <input
                type="checkbox"
                disabled={!t.eligible}
                checked={tasks.includes(t.key)}
                onChange={() => {
                  select(toggle(tasks, t.key))
                  include(works.filter((w) => !w.startsWith(t.key + '/')))
                }}
              />
              <b>
                {t.id}　{t.title} {t.trackLabel}
              </b>
              {!t.eligible && <small>未列入发布清单</small>}
            </label>
            {tasks.includes(t.key) &&
              lib.works
                .filter((w) => w.key === t.key && w.eligible)
                .map((w) => (
                  <label className="option nested" key={w.id}>
                    <input
                      type="checkbox"
                      checked={works.includes(workId(w))}
                      onChange={() => include(toggle(works, workId(w)))}
                    />
                    {w.label} · {tag(w)} {w.media && w.body} {w.at && new Date(w.at).toLocaleString()}{' '}
                    {w.reviews.some((r) => r.public) &&
                      ' · 含 ' + w.reviews.filter((r) => r.public).length + ' 条公开评审'}
                  </label>
                ))}
          </div>
        ))}
      </div>
      <Submit busy={busy}>
        <Download />
        导出站点 · {tasks.length} 题 / {works.length} 件
      </Submit>
    </form>
  )
}
export function History({ lib, open }: { lib: Library; open: Open }) {
  const [filter, set] = useState('')
  const rows = lib.history.filter((r) =>
    filter === 'live' ? active(r) : filter === 'pending' ? done(r) && r.hasWork && !r.reviews.length : true,
  )
  return (
    <div className="page">
      <div className="spread title">
        <div>
          <h1>运行中心</h1>
          <p>查看本机运行与收录记录，跟踪验收并继续评审。</p>
        </div>
        <a className="button" href="#/workspace">
          <Settings2 />
          工作区管理
        </a>
      </div>
      <div className="tabs">
        {[
          ['', '全部'],
          ['live', '运行中'],
          ['pending', '待评审'],
        ].map(([k, v]) => (
          <button key={k} aria-pressed={filter === k} onClick={() => set(k)}>
            {v}
          </button>
        ))}
      </div>
      {rows.length ? (
        rows.map((r) => {
          const task = lib.tasks.find((t) => t.key === r.key)!
          return (
            <div className="history" key={r.id}>
              <div>
                <b>{task.title}</b>
                <p>
                  {r.label} · {when(r)}
                </p>
              </div>
              <span className={'tag ' + r.phase}>{phaseNames[r.phase]}</span>
              <span className="row">
                <button className="button tiny" onClick={() => open({ name: 'log', id: r.id })}>
                  <Terminal />
                  日志
                </button>
                {r.hasWork && done(r) ? (
                  <>
                    {!r.reviews.length && (
                      <button className="button tiny" onClick={() => open({ name: 'review', id: r.id })}>
                        写评审
                      </button>
                    )}
                    <a className="button tiny" href={link(task, r.id)}>
                      作品 <ArrowRight />
                    </a>
                  </>
                ) : (
                  !active(r) && (
                    <button className="button tiny" onClick={() => open({ name: 'run', key: r.key })}>
                      <RefreshCw />
                      重新配置
                    </button>
                  )
                )}
              </span>
            </div>
          )
        })
      ) : (
        <div className="empty">
          <Activity />
          暂无匹配的运行记录
          <a href="#/topics" className="button">
            浏览课题
          </a>
        </div>
      )}
    </div>
  )
}

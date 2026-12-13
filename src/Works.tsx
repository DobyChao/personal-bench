import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowLeftRight,
  Braces,
  Check,
  CheckCheck,
  CircleCheck,
  CircleX,
  Clipboard,
  Columns2,
  EyeOff,
  FileText,
  Globe2,
  Layers,
  Maximize,
  Minimize,
  Monitor,
  PanelLeft,
  PencilLine,
  Play,
  Server,
  Smartphone,
  SquareArrowOutUpRight,
  Table2,
} from 'lucide-react'
import { link, compareLink, type Kind, type Task, type Open, type Work } from './types'
import { MediaFrame, MediaSync } from './Media'

export function KindIcon({ kind }: { kind: Kind }) {
  const Icon = { web: Globe2, code: Braces, service: Server, data: Table2, plan: FileText }[kind]
  return <Icon />
}
export function Copy({ body, label = '复制' }: { body: string; label?: string }) {
  const [result, set] = useState('')
  return (
    <button
      className="button tiny"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(body)
          set('已复制')
        } catch {
          set('请手动复制')
        }
        setTimeout(() => set(''), 1600)
      }}
    >
      {result === '已复制' ? <CheckCheck /> : <Clipboard />}
      {result || label}
    </button>
  )
}
function prettyTime(at?: string) {
  if (!at) return ''
  return new Date(at).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}
export function tag(w: Work) {
  return w.kind === 'reference' ? '参考实现' : w.kind === 'submission' ? '手动收录' : 'CLI 运行'
}
const notSet = '未记录'
function Report({ work: w, open }: { work: Work; open?: Open }) {
  return (
    <section className="report">
      <div className="spread">
        <h3>{w.label}</h3>
        <small className="tag">{tag(w)}</small>
      </div>
      {w.kind === 'reference' && <p>用于复现和对照的参考作品，不代表模型成绩。</p>}
      {w.publishedOn && <small>公开于 {w.publishedOn}</small>}
      {w.approach && <p>{w.approach}</p>}
      {w.tradeoff && (
        <p>
          <b>取舍　</b>
          {w.tradeoff}
        </p>
      )}
      {w.kind !== 'reference' && (
        <dl>
          <dt>模型</dt>
          <dd>{w.model || notSet}</dd>
          {w.requested && (
            <>
              <dt>请求模型</dt>
              <dd>{w.requested}（未经核实）</dd>
            </>
          )}
          <dt>Harness</dt>
          <dd>{w.harness || notSet}</dd>
        </dl>
      )}
      {w.stages?.length > 1 && (
        <>
          <h4>协作链路</h4>
          <ol>
            {w.stages.map((s, i) => (
              <li key={i}>
                <b>{s.role}</b> · {s.actor}
                <p>{s.handoff || notSet}</p>
              </li>
            ))}
          </ol>
        </>
      )}
      {w.phase && __DESKTOP__ && (
        <>
          <dl>
            <dt>运行时长</dt>
            <dd>{w.ms == null ? notSet : (w.ms / 1000).toFixed(2) + ' 秒'}</dd>
            <dt>运行时间</dt>
            <dd>{prettyTime(w.at)}</dd>
          </dl>
          {open && (
            <button className="text" onClick={() => open({ name: 'log', id: w.id })}>
              查看运行日志 <SquareArrowOutUpRight />
            </button>
          )}
        </>
      )}
      <div className="line spread">
        <h4>自动验收</h4>
        <small className={'tag ' + w.status}>
          {w.status === 'PASS'
            ? '通过'
            : w.status === 'FAIL'
              ? '未通过'
              : w.checks.length
                ? '待复核'
                : '未记录'}
        </small>
      </div>
      {w.reason && <p className="bad">{w.reason}</p>}
      {w.checks.length > 0 && (
        <details open={w.checks.length <= 6}>
          <summary>
            {w.checks.filter((c) => c.pass).length} / {w.checks.length} 项通过
          </summary>
          {w.checks.map((c, i) => (
            <div className="check" key={i}>
              {c.pass ? <CircleCheck /> : <CircleX className="bad" />}
              {c.label}
            </div>
          ))}
        </details>
      )}
      <div className="line spread">
        <h4>独立评审</h4>
        {__DESKTOP__ && open && w.phase && (
          <button className="button tiny" onClick={() => open({ name: 'review', id: w.id })}>
            <PencilLine />
            写评审
          </button>
        )}
      </div>
      {!w.reviews.length && <p>{__DESKTOP__ ? '暂无评审' : '暂无公开评审'}</p>}
      {w.reviews.map((r, i) => (
        <div key={i} className="review">
          <div className="spread">
            <b>{r.judge}</b>
            <strong>{r.score == null ? '未评分' : r.score + ' / 100'}</strong>
          </div>
          <small>
            {r.standard || '标准未记录'}
            {__DESKTOP__ && (!r.public ? ' · 私有' : ' · 可导出')}
          </small>
          {r.note && <p>{r.note}</p>}
          {r.dimensions?.map((d) => (
            <p key={d.label}>
              {d.label} · {d.score ?? '未评分'} / {d.max}
              {d.note && '　' + d.note}
            </p>
          ))}
        </div>
      ))}
    </section>
  )
}
const policy = `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; media-src data:; base-uri 'none'; form-action 'none'">`
function service(body: string) {
  return `<!doctype html>${policy}<style>body{font:15px system-ui;padding:16px;background:#f8faf5;color:#1c3028}textarea,pre{font:14px monospace;display:block;width:100%;padding:12px;border:1px solid #b7c4be;border-radius:8px;box-sizing:border-box;white-space:pre-wrap}button{border:none;background:#265546;color:white;padding:10px 16px;border-radius:8px;cursor:pointer}pre{background:#e7ede5}</style>
    <b>Fetch /book</b><p>向当前页面内的服务发送请求。刷新后清空。</p>
    <textarea rows="5" aria-label="请求正文">{"id":"a","room":"A","start":60,"end":120}</textarea><br>
    <button id="post">POST 预订</button> <button id="get">GET 列表</button><pre>等待请求</pre>
    <script>${body.replace(/<\/script/gi, '<\\/script')}</script>
    <script>
    for(const method of ['post','get']){
      document.getElementById(method).onclick=async()=>{
        const box=document.querySelector('pre')
        try{
          const r=await handle(new Request('https://example.invalid/book',method==='get'?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:document.querySelector('textarea').value}))
          box.textContent=r.status+' '+await r.text()
        }catch(err){box.textContent=err.message}
      }
    }
    </script>`
}
function preview(t: Task, w: Work) {
  return t.kind === 'web'
    ? '<!doctype html>' + policy + w.body
    : t.kind === 'service' && t.file === 'handler.js'
      ? service(w.body)
      : ''
}
function Frame({ task: t, work: w, blind = false }: { task: Task; work: Work; blind?: boolean }) {
  const doc = w.media ? '' : preview(t, w)
  // Third-party HTML is opt-in and always isolated in an opaque-origin sandbox.
  const [ready, setReady] = useState(w.trustedSample === true)
  if (w.media) return <MediaFrame media={w.media} />
  if (!doc) return <pre className="source">{w.body}</pre>
  if (!ready)
    return (
      <div className="empty gate">
        <Monitor />
        <h3>交互作品</h3>
        <p>加载后会在隔离预览中运行作品脚本。</p>
        <button className="button" onClick={() => setReady(true)}>
          <Play />
          加载预览
        </button>
      </div>
    )
  return (
    <iframe
      referrerPolicy="no-referrer"
      sandbox="allow-scripts"
      title={blind ? '匿名作品' : '作品预览 · ' + w.label}
      srcDoc={doc}
    />
  )
}
function Viewer({ task: t, work: w }: { task: Task; work: Work }) {
  const [source, setSource] = useState(false)
  const [mobile, setMobile] = useState(false)
  const [full, setFull] = useState(false)
  const viewer = useRef<HTMLDivElement>(null)
  const interactive = t.kind === 'web' || (t.kind === 'service' && t.file === 'handler.js')
  useEffect(() => {
    const escape = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', escape)
    return () => document.removeEventListener('fullscreenchange', escape)
  }, [])
  if (w.media)
    return (
      <div className="viewer">
        <div className="stage">
          <MediaFrame media={w.media} />
        </div>
      </div>
    )
  return (
    <div className="viewer" ref={viewer}>
      <div className="viewerHead spread">
        <div className="row">
          {interactive ? (
            <div className="switch">
              <button
                aria-pressed={!source && !mobile}
                aria-label="桌面宽度"
                onClick={() => {
                  setSource(false)
                  setMobile(false)
                }}
              >
                <Monitor />
              </button>
              <button
                aria-pressed={!source && mobile}
                aria-label="手机宽度"
                onClick={() => {
                  setSource(false)
                  setMobile(true)
                }}
              >
                <Smartphone />
              </button>
              <button aria-pressed={source} onClick={() => setSource(true)}>
                <Braces />
                源码
              </button>
            </div>
          ) : (
            <code>{t.file}</code>
          )}
        </div>
        <div className="row">
          <Copy body={w.body} label="复制文件" />
          <button
            className="icon"
            aria-label={full ? '退出全屏' : '全屏查看'}
            onClick={() => (full ? document.exitFullscreen() : viewer.current?.requestFullscreen())}
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
        </div>
      </div>
      <div className={'stage ' + (mobile && !source ? 'mobile' : '')}>
        {source ? <pre className="source">{w.body}</pre> : <Frame task={t} work={w} />}
      </div>
    </div>
  )
}

export function Exhibit({
  task: t,
  works,
  open,
  id,
}: {
  task: Task
  works: Work[]
  open: Open
  id?: string
}) {
  const selected = works.find((w) => w.id === id)
  if (!works.length || (id && !selected))
    return (
      <div className="empty">
        <Layers />
        {id
          ? '没有找到这件作品'
          : __DESKTOP__
            ? '还没有作品，运行评测或收录已有作品即可开始。'
            : '本题还没有公开作品。'}
        <a className="text" href={link(t) + (id ? '' : '/guide')}>
          {id ? '返回作品展厅' : '查看题面与复现'} <SquareArrowOutUpRight />
        </a>
      </div>
    )
  if (!selected)
    return (
      <div className="exhibition">
        {works.map((w) => (
          <a className="exhibit" key={w.id} href={link(t, w.id)}>
            <div className="miniature" aria-hidden="true" inert>
              {w.media ? (
                <MediaFrame media={w.media} compact />
              ) : t.kind === 'web' && w.trustedSample ? (
                <iframe
                  loading="lazy"
                  tabIndex={-1}
                  title={w.label}
                  sandbox="allow-scripts"
                  referrerPolicy="no-referrer"
                  srcDoc={preview(t, w)}
                />
              ) : (
                <pre>{w.body.slice(0, 850)}</pre>
              )}
            </div>
            <div className="exhibitBody">
              <div className="spread">
                <h3>{w.label}</h3>
                <SquareArrowOutUpRight />
              </div>
              {w.kind !== 'reference' && (
                <small>
                  模型 {w.model || notSet} · Harness {w.harness || notSet}
                </small>
              )}
              {w.publishedOn && <small>公开于 {w.publishedOn}</small>}
              {w.approach && <p>{w.approach}</p>}
              <div className="meta">
                <span>{tag(w)}</span>
                {w.media && <span>{w.body}</span>}
                {w.reviews.length > 0 && <span>{w.reviews.length} 份评审</span>}
                <span className={'tag ' + w.status}>
                  {w.status === 'PASS'
                    ? '验收通过'
                    : w.status === 'FAIL'
                      ? '验收未通过'
                      : w.checks.length
                        ? '待复核'
                        : '验收未记录'}
                </span>
              </div>
              {w.status === 'FAIL' && <p className="bad">{w.reason}</p>}
            </div>
          </a>
        ))}
      </div>
    )
  return (
    <>
      <div className="picks">
        <a href={link(t)}>
          <ArrowLeft />
          全部作品
        </a>
        {works.map((w) => (
          <a href={link(t, w.id)} className={selected === w ? 'selected' : ''} key={w.id}>
            {w.label}
            <small>{__DESKTOP__ && w.phase ? prettyTime(w.at) : tag(w)}</small>
          </a>
        ))}
      </div>
      <div className="workspace">
        <Viewer task={t} work={selected} key={selected.id} />
        <aside className="panel">
          <Report work={selected} open={open} />
        </aside>
      </div>
    </>
  )
}

export function Compare({ task, works, query }: { task: Task; works: Work[]; query?: string }) {
  if (works.length < 2)
    return (
      <div className="empty">
        <Columns2 />
        本题当前分档需要至少两件{__DESKTOP__ ? '' : '公开'}作品才能对比。
        <a className="text" href={link(task)}>
          查看作品展厅
        </a>
      </div>
    )
  const params = new URLSearchParams(query)
  const ids = ['a', 'b'].map((k) => params.get(k) ?? '')
  const valid = ids[0] !== ids[1] && ids.every((id) => works.some((w) => w.id === id))
  return (
    <Pair
      task={task}
      works={works}
      initial={valid ? ids : works.slice(0, 2).map((w) => w.id)}
      key={task.key + query}
    />
  )
}
function Pair({ task: t, works, initial }: { task: Task; works: Work[]; initial: string[] }) {
  const [ids, pick] = useState(initial)
  const [blind, hide] = useState(false)
  const [vote, choose] = useState('')
  const [curtain, setCurtain] = useState(false)
  const [split, slide] = useState(50)
  const pair = ids.map((id, i) => works.find((w) => w.id === id) ?? works[i])
  const selectPair = (a: string, b: string) => {
    pick([a, b])
    choose('')
    history.replaceState(null, '', compareLink(t, a, b))
  }
  const show = (w: Work): ReactNode => <Frame task={t} work={w} key={w.id} blind={blind} />
  return (
    <div className="compareContent">
      <div className="compareBar spread">
        <div className="switch">
          <button aria-pressed={!curtain} onClick={() => setCurtain(false)}>
            <Columns2 />
            并排
          </button>
          <button aria-pressed={curtain} onClick={() => setCurtain(true)}>
            <PanelLeft />
            拉帘
          </button>
        </div>
        <div className="row">
          {!blind && (
            <button
              className="button"
              onClick={() => {
                selectPair(ids[1], ids[0])
              }}
            >
              <ArrowLeftRight />
              交换
            </button>
          )}
          <button
            className="button solid"
            onClick={() => {
              if (!blind && Math.random() < 0.5) pick([ids[1], ids[0]])
              if (blind) history.replaceState(null, '', compareLink(t, ids[0], ids[1]))
              hide(!blind)
              choose('')
            }}
          >
            <EyeOff />
            {blind ? '结束盲看' : '随机盲看'}
          </button>
        </div>
      </div>
      {blind ? (
        <div className="notice">已随机排列并隐藏评审和来源。作品正文可能含有署名。</div>
      ) : (
        vote && (
          <div className="notice">
            <Check />
            本次偏好 · {vote}
          </div>
        )
      )}
      <div className="pair selectPair">
        {pair.map((w, i) => (
          <div className="row" key={i}>
            <b>{i ? 'B' : 'A'}</b>
            {blind ? (
              <button
                className="button"
                onClick={() => {
                  history.replaceState(null, '', compareLink(t, ids[0], ids[1]))
                  choose((i ? 'B' : 'A') + ' / ' + w.label)
                  hide(false)
                }}
              >
                选择此作品并揭晓
              </button>
            ) : (
              <select
                aria-label={i ? '作品 B' : '作品 A'}
                value={w.id}
                onChange={(e) => {
                  selectPair(i ? ids[0] : e.target.value, i ? e.target.value : ids[1])
                }}
              >
                {works.map((x) => (
                  <option key={x.id} value={x.id} disabled={x.id === ids[1 - i]}>
                    {x.label} · {x.phase ? prettyTime(x.at) : tag(x)}
                  </option>
                ))}
              </select>
            )}
          </div>
        ))}
      </div>
      <Synced works={pair} key={ids.join('/')}>
        {curtain ? (
          <div className="curtain">
            <div className="stage">{show(pair[1])}</div>
            <div className="stage over" style={{ clipPath: 'inset(0 ' + (100 - split) + '% 0 0)' }}>
              {show(pair[0])}
            </div>
            <i style={{ left: split + '%' }} />
            <input
              type="range"
              aria-label="对比拉帘位置"
              value={split}
              onChange={(e) => slide(+e.target.value)}
            />
          </div>
        ) : (
          <div className="pair">
            {pair.map((w) => (
              <div className="stage" key={w.id}>
                {show(w)}
              </div>
            ))}
          </div>
        )}
      </Synced>
      {!blind && (
        <div className="pair reports">
          {pair.map((w) => (
            <div className="panel" key={w.id}>
              <Report work={w} />
              <a className="back" href={link(t, w.id)}>
                打开作品 <SquareArrowOutUpRight />
              </a>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
function Synced({ works, children }: { works: Work[]; children: ReactNode }) {
  return works.some((w) => w.media) ? <MediaSync>{children}</MediaSync> : children
}

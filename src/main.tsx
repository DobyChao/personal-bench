import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import {
  Activity,
  ArrowUpRight,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Boxes,
  ChevronRight,
  CircleAlert,
  ChartNoAxesCombined,
  Palette,
  LibraryBig,
  Monitor,
  Download,
  Github,
  Grid2x2,
  Layers3,
  LayoutGrid,
  List,
  Play,
  Plus,
  Search,
  Settings2,
  X,
} from 'lucide-react'
import { Art } from './Art'
import { KindIcon, tag } from './Works'
import { Topic } from './Topic'
import { Dialogs, History, Workspace } from './Studio'
import {
  active,
  phaseNames,
  kinds,
  link,
  message,
  type Kind,
  type Library,
  type Open,
  type Popup,
  type Task,
} from './types'
import './style.css'
import './shell.css'

function Gallery({ lib, open, home }: { lib: Library; open: Open; home: boolean }) {
  const [idx, select] = useState(0)
  const [q, search] = useState('')
  const [kind, filter] = useState('')
  const [grid, setGrid] = useState(true)
  const { tasks, works } = lib
  if (!tasks.length)
    return (
      <div className="empty">
        <BookOpen />
        <h2>暂无已公开课题</h2>
      </div>
    )
  const t = tasks[idx % tasks.length]
  const recent = works.find((w) => w.key === t.key)
  const results = tasks.filter(
    (x) =>
      (!kind || kind === x.kind) &&
      [x.title, x.id, x.summary, kinds[x.kind]].join(' ').toLowerCase().includes(q.trim().toLowerCase()),
  )
  const categories = Object.keys(kinds) as Kind[]
  return (
    <>
      {home ? (
        <>
          <section className={'hero ' + t.art} aria-label="课题精选">
            <div className="heroArt" key={t.key}>
              <Art hero art={t.art} />
            </div>
            <div className="heroText">
              <div className="eyebrow">
                <span className="sunMark" />
                课题精选 <em>/</em> <b>{t.id}</b>
              </div>
              <h1>{t.title}</h1>
              <p>{t.summary}</p>
              <div className="row">
                <a className="button solid" href={link(t)}>
                  {recent ? '查看作品' : '查看课题'} <ArrowUpRight />
                </a>
                {__DESKTOP__ && t.prompt ? (
                  <button className="button glass" onClick={() => open({ name: 'run', key: t.key })}>
                    <Play />
                    运行评测
                  </button>
                ) : (
                  <a href={link(t) + '/guide'} className="button glass">
                    <BookOpen />
                    题面与复现
                  </a>
                )}
              </div>
            </div>
            {tasks.length > 1 && (
              <div className="slider">
                <button aria-label="上一题" onClick={() => select((idx + tasks.length - 1) % tasks.length)}>
                  <ArrowLeft />
                </button>
                <span>
                  {String((idx % tasks.length) + 1).padStart(2, '0')} <i>/</i>{' '}
                  {String(tasks.length).padStart(2, '0')}
                </span>
                <button aria-label="下一题" onClick={() => select((idx + 1) % tasks.length)}>
                  <ArrowRight />
                </button>
              </div>
            )}
          </section>
          <Overview lib={lib} />
        </>
      ) : (
        <section className="catalog page">
          <div className="bar">
            <div className="row">
              <h2>全部课题</h2>
              <span className="count">{results.length}</span>
            </div>
            <div className="filters">
              {['', ...categories]
                .filter((k) => !k || tasks.some((x) => x.kind === k))
                .map((k) => (
                  <button key={k} aria-pressed={k === kind} onClick={() => filter(k)}>
                    {k ? kinds[k as Kind] : '全部'}
                  </button>
                ))}
            </div>
            <div className="controls">
              <label className="search">
                <Search />
                <input
                  type="search"
                  aria-label="搜索课题"
                  placeholder="搜索课题…"
                  value={q}
                  onChange={(e) => search(e.target.value)}
                />
                {q && (
                  <button aria-label="清空搜索" onClick={() => search('')}>
                    <X />
                  </button>
                )}
              </label>
              <div className="switch">
                <button aria-label="网格视图" aria-pressed={grid} onClick={() => setGrid(true)}>
                  <Grid2x2 />
                </button>
                <button aria-label="列表视图" aria-pressed={!grid} onClick={() => setGrid(false)}>
                  <List />
                </button>
              </div>
            </div>
          </div>
          <div className={grid ? 'cards' : 'list'}>
            {results.map((task) => (
              <TaskCard key={task.key} task={task} lib={lib} />
            ))}
          </div>
          {!results.length && (
            <div className="empty">
              <Search />
              <h3>没有匹配的课题</h3>
              <button
                className="button"
                onClick={() => {
                  search('')
                  filter('')
                }}
              >
                清空筛选
              </button>
            </div>
          )}
        </section>
      )}
    </>
  )
}
function TaskCard({ lib, task: t }: { lib: Library; task: Task }) {
  const all = lib.works.filter((w) => w.key === t.key)
  const samples = all.filter((w) => w.kind === 'reference').length
  return (
    <a href={link(t)} className="card">
      <div className="cover">
        <Art art={t.art} />
        <span className="code">
          {t.id}
          {t.track !== 'S' && ' / ' + t.track}
        </span>
      </div>
      <div className="caption">
        <div className="spread">
          <h3>{t.title}</h3>
          <ArrowUpRight />
        </div>
        <p>{t.summary}</p>
        <div className="meta">
          <span>
            <KindIcon kind={t.kind} />
            {kinds[t.kind]}
          </span>
          {__DESKTOP__ && t.source === 'local' && <span className="private">本地</span>}
          {__DESKTOP__ && t.source === 'external' && (
            <span className="private">{t.eligible ? '外挂' : '私有'}</span>
          )}
          <span>
            <Layers3 />
            {all.length
              ? samples === all.length
                ? samples + ' 份参考实现'
                : all.length + ' 件作品'
              : '暂无作品'}
          </span>
        </div>
      </div>
    </a>
  )
}

function Overview({ lib }: { lib: Library }) {
  const { tasks, works } = lib
  const entries = works.filter((w) => w.kind !== 'reference')
  const dated = __DESKTOP__
    ? []
    : entries.filter((w) => w.publishedOn).sort((a, b) => b.publishedOn!.localeCompare(a.publishedOn!))
  const recent = __DESKTOP__ && lib.history.length > 0
  const picks = (recent ? lib.history : dated.length ? dated : entries.length ? entries : works).slice(0, 5)
  const heading = recent
    ? '最近运行'
    : dated.length
      ? '最近公开'
      : entries.length
        ? __DESKTOP__
          ? '参评作品'
          : '公开作品'
        : '参考作品'
  const features = tasks.slice(0, 3)
  const stats = [
    ['课题', new Set(tasks.map((t) => t.id)).size],
    ['参考实现', works.length - entries.length],
    [__DESKTOP__ ? '参评作品' : '公开参评作品', entries.length],
    [__DESKTOP__ ? '独立评审' : '公开评审', entries.reduce((n, w) => n + w.reviews.length, 0)],
  ]
  return (
    <>
      <section className="overview" aria-label="评测总览">
        <div className="explain">
          <b>{__DESKTOP__ ? '本地工作台' : '公开作品集'}</b>
          <p>
            {__DESKTOP__
              ? '选择课题，运行模型或收录已有作品。'
              : entries.length
                ? '从真实交付物了解模型与 Harness 的表现。'
                : works.length
                  ? '当前仅展示参考实现，供复现与对照。'
                  : '选择课题，了解要求与复现步骤。'}
          </p>
        </div>
        {stats.map(([label, value]) => (
          <div className="amount" key={label}>
            <strong>{value}</strong>
            <small>{label}</small>
          </div>
        ))}
      </section>
      <div className="spread homeTitle">
        <h2>探索课题</h2>
        <a className="text" href="#/topics">
          全部课题 <ArrowRight />
        </a>
      </div>
      <div className="cards">
        {features.map((task) => (
          <TaskCard key={task.key} task={task} lib={lib} />
        ))}
      </div>
      <div className="spread homeTitle">
        <h2>{heading}</h2>
        {__DESKTOP__ && recent && (
          <a className="text" href="#/runs">
            全部记录 <ArrowRight />
          </a>
        )}
      </div>
      {!recent && !entries.length && (
        <p className="homeIntro">
          {works.length ? '以下为参考实现，供复现和对照，不代表模型成绩。' : '当前题库还没有作品。'}
        </p>
      )}
      {!!picks.length && (
        <div className="feed">
          {picks.map((w) => {
            const t = tasks.find((x) => x.key === w.key)!
            const history = __DESKTOP__ && w.phase
            return (
              <a key={w.key + '/' + w.id} href={history && !w.hasWork ? '#/runs' : link(t, w.id)}>
                <span className="feedArt">
                  <Art art={t.art} />
                </span>
                <div>
                  <b>{w.label}</b>
                  <small>
                    {t.title} · {tag(w)}
                  </small>
                </div>
                {!__DESKTOP__ && w.publishedOn && <small className="stamp">{w.publishedOn}</small>}
                {history && w.at && <small className="stamp">{new Date(w.at).toLocaleString('zh-CN')}</small>}
                <small className={'tag ' + (w.phase || w.status || '')}>
                  {history
                    ? phaseNames[w.phase!]
                    : w.status === 'PASS'
                      ? '验收通过'
                      : w.status === 'FAIL'
                        ? '验收未通过'
                        : '验收未记录'}
                </small>
                <ChevronRight />
              </a>
            )
          })}
        </div>
      )}
    </>
  )
}

const palettes = ['山岚', '松林', '深海', '紫藤']
function PalettePicker() {
  const [theme, set] = useState(() => {
    try {
      return palettes.find((p) => p === localStorage.getItem('pb-theme')) || palettes[0]
    } catch {
      return palettes[0]
    }
  })
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('pb-theme', theme)
    } catch {}
  }, [theme])
  return (
    <label className="palette icon" title={'配色 · ' + theme}>
      <Palette />
      <select aria-label="界面配色" value={theme} onChange={(e) => set(e.target.value)}>
        {palettes.map((p) => (
          <option key={p}>{p}</option>
        ))}
      </select>
    </label>
  )
}
function App() {
  const [lib, setLib] = useState<Library | null>(null)
  const [error, setError] = useState('')
  const [hash, route] = useState(location.hash)
  const [popup, open] = useState<Popup | null>(null)
  const reload = async () => {
    try {
      setLib(
        __DESKTOP__
          ? await window.pb.request<Library>('catalog')
          : JSON.parse(document.getElementById('catalog')!.textContent!),
      )
      setError('')
    } catch (e) {
      setError(message(e))
    }
  }
  useEffect(() => {
    void reload()
    const nav = () => {
      route(location.hash)
      open(null)
      window.scrollTo(0, 0)
    }
    addEventListener('hashchange', nav)
    let off: undefined | (() => void)
    if (__DESKTOP__)
      off = window.pb.subscribe((event) => {
        if (event.run) void reload()
      })
    return () => {
      removeEventListener('hashchange', nav)
      off?.()
    }
  }, [])

  const [path, query] = hash.slice(1).split('?')
  const [page = '', id, tier = 'S', section, work] = path.split('/').filter(Boolean)
  const task = lib?.tasks.find((t) => t.id === id && t.track === tier)
  const history = __DESKTOP__ && page === 'runs'
  const workspace = __DESKTOP__ && page === 'workspace'
  const topics = page === 'topics' || page === 'compare'
  const title =
    task?.title ?? (topics ? '课题库' : history ? '运行中心' : workspace ? '工作区管理' : '评测总览')
  useEffect(() => {
    document.title = title + ' · PersonalBench'
    if (lib && page === 'compare') location.replace(task ? link(task) + '/compare' : '#/topics')
  }, [title, page, task, lib])
  return (
    <>
      <header className="top">
        <div className="wrap">
          <a href="#/" className="brand">
            <svg viewBox="0 0 36 34" aria-hidden>
              <path fill="var(--orange)" d="m0 26 9-24h11l-9 24zm14 6 9-24h11l-9 24z" />
            </svg>
            PersonalBench
          </a>
          <nav aria-label="主导航">
            <a href="#/" aria-current={!topics && !history && !workspace}>
              <ChartNoAxesCombined />
              评测总览
            </a>
            <a href="#/topics" aria-current={topics}>
              <LayoutGrid />
              课题库
            </a>
            {__DESKTOP__ && (
              <>
                <a href="#/runs" aria-current={history}>
                  <Activity />
                  运行中心{lib?.history.some(active) && <i className="pulse" />}
                </a>
                <a href="#/workspace" aria-current={workspace}>
                  <Settings2 />
                  工作区管理
                </a>
              </>
            )}
          </nav>
          <div className="row tools">
            <span className="edition">
              {__DESKTOP__ ? (
                <>
                  <Monitor />
                  本地工作台
                </>
              ) : (
                <>
                  <LibraryBig />
                  公开作品集
                </>
              )}
            </span>
            <PalettePicker />
            {__DESKTOP__ ? (
              <>
                <button className="button exportBtn" onClick={() => open({ name: 'export' })}>
                  <Download />
                  导出站点
                </button>
                <button className="solid button" onClick={() => open({ name: 'create' })}>
                  <Plus />
                  新建课题
                </button>
              </>
            ) : (
              <a
                className="button"
                target="_blank"
                rel="noopener noreferrer"
                href="https://github.com/DobyChao/personal-bench"
              >
                <Github />
                GitHub
                <ArrowUpRight />
              </a>
            )}
          </div>
        </div>
      </header>
      <main className={'wrap' + (topics && task ? ' taskWrap' : '')}>
        {error && (
          <div className="notice error">
            <CircleAlert />
            {error}
            <button onClick={reload}>重试</button>
          </div>
        )}
        {__DESKTOP__ && lib?.warning && <div className="notice">{lib.warning}</div>}
        {lib &&
          (__DESKTOP__ && history ? (
            <History lib={lib} open={open} />
          ) : __DESKTOP__ && workspace ? (
            <Workspace lib={lib} open={open} reload={reload} />
          ) : topics && task ? (
            <Topic
              task={task}
              lib={lib}
              open={open}
              section={page === 'compare' ? 'compare' : section}
              id={work}
              query={query}
            />
          ) : topics && id ? (
            <div className="empty">
              <Boxes />
              没有可查看的课题
              <a href="#/topics">
                返回题库 <ChevronRight />
              </a>
            </div>
          ) : (
            <Gallery lib={lib} open={open} home={!topics} />
          ))}
      </main>
      <footer className="wrap">
        <span>
          PersonalBench <i>/</i> Bring Your Own Task
        </span>
        <span>{__DESKTOP__ ? '本地工作台' : '公开作品集'} · 参考实现不代表模型成绩</span>
      </footer>
      {__DESKTOP__ && popup && lib && (
        <Dialogs lib={lib} popup={popup} open={open} reload={reload} key={popup.name + popup.id} />
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)

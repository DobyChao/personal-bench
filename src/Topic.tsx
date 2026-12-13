import { useEffect, useState, type CSSProperties } from 'react'
import {
  BookOpen,
  Layers,
  Columns2,
  ChartColumn,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Search,
  Upload,
  ArrowLeft,
} from 'lucide-react'
import { Art } from './Art'
import { Guide } from './Guide'
import { Results } from './Results'
import { Compare, Exhibit } from './Works'
import { link, go, kinds, compareLink, type Library, type Task, type Open } from './types'

type Props = { lib: Library; task: Task; open: Open; section?: string; id?: string; query?: string }
const tabs = [
  ['', Layers, '作品展厅'],
  ['results', ChartColumn, '评测结果'],
  ['compare', Columns2, '作品对比'],
  ['guide', BookOpen, '题面与复现'],
] as const
const limit = (width: number) => Math.max(191, Math.min(326, width))
function preference(name: string) {
  try {
    return localStorage.getItem('pb-' + name)
  } catch {
    return null
  }
}
function save(name: string, value: string) {
  try {
    localStorage.setItem('pb-' + name, value)
  } catch {}
}
export function Topic({ lib, task: t, open, section = '', id, query }: Props) {
  const [hidden, hide] = useState(() => preference('collapsed') === '1')
  const [width, setWidth] = useState(() => limit(Number(preference('width')) || 230))
  const [q, search] = useState('')
  useEffect(() => save('collapsed', hidden ? '1' : '0'), [hidden])
  useEffect(() => save('width', String(width)), [width])
  const works = lib.works.filter((w) => w.key === t.key)
  const siblings = lib.tasks.filter((x) => x.id === t.id)
  const track = (x: Task) => x.trackLabel || x.track
  const mode = tabs.find(([key]) => key === section)?.[0] ?? ''
  const selected = section === 'work' ? id : mode === '' ? section : undefined
  const matches = lib.tasks.filter((x) =>
    [x.id, x.title, x.trackLabel, kinds[x.kind]].join(' ').toLowerCase().includes(q.trim().toLowerCase()),
  )
  return (
    <div
      className={'taskShell' + (hidden ? ' folded' : '')}
      style={{ '--rail': width + 'px' } as CSSProperties}
    >
      {!hidden && (
        <aside className="rail" aria-label="课题索引">
          <div className="spread">
            <a href="#/topics">
              <ArrowLeft />
              课题库
            </a>
            <button className="icon" onClick={() => hide(true)} aria-label="收起课题索引">
              <PanelLeftClose />
            </button>
          </div>
          <label className="search">
            <Search />
            <input
              type="search"
              aria-label="查找课题"
              placeholder="查找课题"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <div className="railItems">
            {matches.map((x) => (
              <a href={link(x)} key={x.key} aria-current={t === x}>
                <span className="railArt">
                  <Art art={x.art} />
                </span>
                <div>
                  <small>
                    {x.id}
                    {(x.track !== 'S' || x.trackLabel) && ' / ' + track(x)}
                  </small>
                  <b>{x.title}</b>
                </div>
              </a>
            ))}
            {!matches.length && <small>没有匹配的课题</small>}
          </div>
          <div
            tabIndex={0}
            role="separator"
            aria-label="课题索引宽度"
            aria-orientation="vertical"
            aria-valuemin={191}
            aria-valuemax={326}
            aria-valuenow={width}
            className="grip"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              e.preventDefault()
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId))
                setWidth(
                  limit(Math.round(e.clientX - e.currentTarget.parentElement!.getBoundingClientRect().left)),
                )
            }}
            onDoubleClick={() => setWidth(230)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                e.preventDefault()
                setWidth(limit(width + (e.key === 'ArrowRight' ? 12 : -12)))
              }
            }}
          />
        </aside>
      )}
      <div className="content">
        <div className="crumbs row">
          {hidden && (
            <button aria-label="展开课题索引" className="icon unfold" onClick={() => hide(false)}>
              <PanelLeftOpen />
            </button>
          )}
          <a href="#/topics">课题库</a>
          <ChevronRight />
          <code>{t.id}</code>
          <span>·</span>
          {kinds[t.kind]}
          {siblings.length === 1 && t.trackLabel && <span>{t.trackLabel}</span>}
          {__DESKTOP__ && (
            <small className="scope">
              {!t.eligible
                ? '仅本地可见'
                : t.source === 'external'
                  ? '外挂内容仓'
                  : t.source === 'local'
                    ? '本地自建'
                    : '内置课题'}
            </small>
          )}
        </div>
        <div className="spread title">
          <div>
            <h1>{t.title}</h1>
            <p>{t.summary}</p>
          </div>
          <div className="row actions">
            {siblings.length > 1 && (
              <select
                aria-label="分档"
                value={t.key}
                onChange={(e) => go('#/topics/' + e.target.value + (mode ? '/' + mode : ''))}
              >
                {siblings.map((x) => (
                  <option key={x.key} value={x.key}>
                    {track(x)}
                  </option>
                ))}
              </select>
            )}
            {__DESKTOP__ && (
              <button className="button" onClick={() => open({ name: 'submit', key: t.key })}>
                <Upload />
                收录作品
              </button>
            )}
            {__DESKTOP__ && t.prompt && (
              <button className="button solid" onClick={() => open({ name: 'run', key: t.key })}>
                <Play />
                运行评测
              </button>
            )}
          </div>
        </div>
        <div role="navigation" aria-label="课题内容" className="tabs topicTabs">
          {tabs.map(([k, Icon, title]) => (
            <a key={k} href={link(t) + (k ? '/' + k : '')} aria-current={mode === k ? 'page' : undefined}>
              <Icon />
              {title}
              {!k && <small className="count">{works.length}</small>}
            </a>
          ))}
        </div>
        <div key={t.key}>
          {mode === 'guide' ? (
            <Guide task={t} />
          ) : mode === 'compare' ? (
            <Compare task={t} works={works} query={query} />
          ) : mode === 'results' ? (
            <Results task={t} works={works} open={open} compare={(a, b) => go(compareLink(t, a, b))} />
          ) : (
            <Exhibit task={t} works={works} open={open} id={selected} />
          )}
        </div>
      </div>
    </div>
  )
}

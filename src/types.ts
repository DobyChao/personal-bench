import type { GuideData } from './guideTypes'
import type { Media } from './mediaTypes'
export type Kind = 'web' | 'code' | 'data' | 'plan' | 'service'
export type Task = {
  key: string
  id: string
  track: string
  trackLabel?: string
  title: string
  kind: Kind
  summary: string
  file: string
  prompt: string | null
  art: string
  gates: string[]
  rubric: string[]
  guide: GuideData
  source?: 'external' | 'local' | 'builtin'
  eligible?: boolean
}
export type Review = {
  dimensions?: { label: string; score: number | null; max: number; note?: string | null }[]
  judge: string
  score: number | null
  note: string | null
  standard?: string
  public?: boolean
}
export type Phase = 'QUEUED' | 'RUNNING' | 'VERIFYING' | 'PASS' | 'FAIL' | 'REVIEW' | 'ERROR' | 'CANCELLED'
export type Work = {
  key: string
  id: string
  kind: 'reference' | 'run' | 'submission'
  body: string
  media?: Media | null
  hasWork?: boolean
  label: string
  model?: string
  requested?: string
  harness?: string
  status?: 'PASS' | 'FAIL'
  reason?: string
  trustedSample?: boolean
  approach?: string
  tradeoff?: string
  eligible?: boolean
  stages: { role: string; actor: string; handoff?: string }[]
  checks: { label: string; pass: boolean }[]
  reviews: Review[]
  phase?: Phase
  log?: string
  publishedOn?: string
  at?: string
  ms?: number
  error?: string
  sha?: string
}
export type Run = Work & { phase: Phase; at: string }
export type Library = {
  tasks: Task[]
  works: Work[]
  history: Run[]
  tools: Record<string, string | null>
  home: string
  contentDir?: string
  warning?: string
}
export type Signal = { run?: Run; id?: string; entry?: string }
export type Popup = {
  name: 'run' | 'submit' | 'review' | 'create' | 'export' | 'log'
  key?: string
  id?: string
  ids?: string[]
}
export type Open = (popup: Popup | null) => void
declare global {
  const __DESKTOP__: boolean
  interface Window {
    pb: {
      request: <T = void>(action: string, payload?: unknown) => Promise<T>
      subscribe: (cb: (event: Signal) => void) => () => void
    }
  }
}
export const active = (r: Work) => ['QUEUED', 'RUNNING', 'VERIFYING'].includes(r.phase ?? '')
export const phaseNames: Record<Phase, string> = {
  QUEUED: '排队中',
  RUNNING: '运行中',
  VERIFYING: '验收中',
  PASS: '验收通过',
  FAIL: '验收未通过',
  REVIEW: '待人工复核',
  ERROR: '运行出错',
  CANCELLED: '已取消',
}
export const kinds: Record<Kind, string> = {
  web: '网页交互',
  code: '代码算法',
  service: '服务接口',
  data: '数据分析',
  plan: '方案设计',
}
export const workId = (w: Work) => w.key + '/' + w.id
export const message = (e: unknown) =>
  String(e instanceof Error ? e.message : e).replace(/^Error invoking remote method .*?Error: /, '')
export const go = (href: string) => {
  location.hash = href
}
export const link = (task: Task, id?: string) => '#/topics/' + task.key + (id ? '/work/' + id : '')
export const compareLink = (task: Task, a?: string, b?: string) =>
  link(task) + '/compare' + (a && b ? '?a=' + encodeURIComponent(a) + '&b=' + encodeURIComponent(b) : '')

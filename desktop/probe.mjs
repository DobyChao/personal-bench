import { BrowserWindow, session } from 'electron'
import { randomUUID } from 'node:crypto'

// These functions execute inside an ephemeral Chromium renderer. No Electron
// preload, filesystem, service process or host-side eval is available to a submission.
async function webChecks({ width, suite }) {
  const out = {}
  const find = (s) => document.querySelector(s)
  const shown = (e) =>
    !!e && e.getBoundingClientRect().height > 0 && getComputedStyle(e).visibility !== 'hidden'
  const all = (s) => Array.from(document.querySelectorAll(s)).filter(shown)
  const tick = () => new Promise((resolve) => setTimeout(resolve, 40))
  const fits = () => document.documentElement.scrollWidth <= width + 1 && innerWidth === width
  let layout = fits()
  out['页面有可见内容'] = !!(document.body.innerText.trim() || all('svg,canvas,img').length)
  if (suite === 'PB01') {
    const names = ['松谷', '雪峰', '云脊', '松谷']
    let focusable = true,
      state = true,
      correct = true
    for (const [i, key] of ['pine', 'snow', 'cloud', 'pine'].entries()) {
      const el = find('button[data-route="' + key + '"]')
      if (!shown(el)) {
        focusable = state = correct = false
        continue
      }
      el.focus()
      focusable &&= document.activeElement === el && el.tabIndex >= 0
      if (i) el.click()
      await tick()
      const selected = all('[data-route][aria-pressed=true]')
      state &&=
        selected.length === 1 && selected[0] === el && all('[data-route][aria-pressed=false]').length === 2
      const detail = find('#detail')
      const s = detail?.innerText.replace(/\s/g, '') ?? ''
      correct &&=
        shown(detail) &&
        s.includes(names[i]) &&
        s.includes([4.2, 12.4, 8.6, 4.2][i] + 'km') &&
        s.includes([180, 1080, 640, 180][i] + 'm')
      layout &&= fits()
    }
    out['默认路线、切换与里程'] = correct
    out['唯一选中与键盘焦点'] = state && focusable
    out['风景图形或插画'] =
      !!all('svg,canvas,img').length || all('*').some((e) => getComputedStyle(e).backgroundImage !== 'none')
  }
  if (suite === 'PB02') {
    const titles = () =>
      all('[data-album]')
        .map((el) => el.dataset.album)
        .join()
    const input = find('#search'),
      order = find('#order')
    const enter = async (query) => {
      if (input) {
        input.value = query
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }
      await tick()
      layout &&= fits()
    }
    out['三张唱片资料与初始排序'] =
      titles() === 'Tide,Drift,Ember' &&
      all('[data-album]').every((el, i) =>
        [el.dataset.album, ['Mori', 'Mori', 'Aya'][i], [2024, 2021, 2018][i]].every((v) =>
          el.innerText.includes(v),
        ),
      )
    await enter('  mORi ')
    const filtered = titles() === 'Tide,Drift'
    if (order) {
      order.value = 'asc'
      order.dispatchEvent(new Event('change', { bubbles: true }))
    }
    await tick()
    out['作者检索与排序联动'] = filtered && titles() === 'Drift,Tide'
    await enter('mbE')
    out['标题检索'] = titles() === 'Ember'
    await enter('unlisted')
    const empty = shown(find('#empty')) && !titles()
    find('#reset')?.click()
    await tick()
    out['无结果提示与重置'] =
      empty && !input?.value && order?.value === 'desc' && titles() === 'Tide,Drift,Ember'
  }
  out['无横向溢出'] = layout && fits()
  return out
}

async function requests(calls, handler) {
  const codes = []
  let items
  for (const call of calls) {
    const opts =
      call === 'GET' || call === '404'
        ? {}
        : {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: typeof call === 'string' ? call : JSON.stringify(call),
          }
    const response = await handler(
      new Request('https://example.invalid/' + (call === '404' ? 'other' : 'book'), opts),
    )
    if (!(response instanceof Response)) throw Error()
    codes.push(response.status)
    if (call === 'GET') items = await response.json()
  }
  return { codes, items }
}

export function restrict(ses) {
  ses.setPermissionCheckHandler(() => false)
  ses.setPermissionRequestHandler((_wc, _name, callback) => callback(false))
  ses.on('will-download', (event) => event.preventDefault())
}

export async function probe(type, body, args) {
  const ses = session.fromPartition('probe-' + randomUUID(), { cache: false })
  restrict(ses)
  ses.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !d.url.startsWith('data:') }))
  const win = new BrowserWindow({
    show: false,
    useContentSize: true,
    width: args.width || 800,
    height: 850,
    enableLargerThanScreen: true,
    webPreferences: {
      session: ses,
      nodeIntegration: false,
      sandbox: true,
      contextIsolation: true,
      backgroundThrottling: false,
      disableDialogs: true,
    },
  })
  win.removeMenu()
  win.setContentSize(args.width || 800, 850)
  const wc = win.webContents
  wc.setWindowOpenHandler(() => ({ action: 'deny' }))
  wc.on('will-navigate', (e) => e.preventDefault())
  let errors = 0,
    timer
  wc.on('console-message', (event) => {
    if (event.level === 'error') errors++
  })
  async function run() {
    const prefix =
      "<!doctype html><meta charset=\"utf-8\"><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'\">"
    await win.loadURL(
      'data:text/html;charset=utf-8,' + encodeURIComponent(prefix + (type === 'web' ? body : '')),
    )
    if (type === 'web') {
      wc.enableDeviceEmulation({
        screenPosition: 'desktop',
        screenSize: { width: args.width, height: 850 },
        viewSize: { width: args.width, height: 850 },
        deviceScaleFactor: 1,
        scale: 1,
      })
    }
    const data = JSON.stringify(args)
    try {
      if (type === 'web') {
        const result = await wc.executeJavaScriptInIsolatedWorld(999, [
          { code: '(' + webChecks + ')(' + data + ')' },
        ])
        return { ...result, 无控制台错误: errors === 0 }
      }
      const expression =
        type === 'code'
          ? data +
            '.map(c=>{const before=JSON.stringify(c);const result=route(...c);return {result,unchanged:before===JSON.stringify(c)}})'
          : '(' + requests + ')(' + data + ',handle)'
      return await wc.executeJavaScript('(()=>{ "use strict";\n' + body + '\n;return ' + expression + '})()')
    } catch {
      throw Object.assign(Error('交付代码调用失败'), { code: 'BAD_OUTPUT' })
    }
  }
  try {
    return await Promise.race([
      run(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Object.assign(Error('渲染超时'), { code: 'PROBE_TIMEOUT' })), 8000)
      }),
    ])
  } finally {
    clearTimeout(timer)
    if (!win.isDestroyed()) win.destroy()
  }
}

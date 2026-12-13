import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { requireThat, store } from './io.mjs'

export function inject(html, bundle) {
  requireThat(html.includes('<!--pb-data-->'), '站点模板不完整')
  const data = JSON.stringify(bundle)
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026')
  return html.replace(
    '<!--pb-data-->',
    () => '<script type="application/json" id="catalog">' + data + '</script>',
  )
}

// Write a fresh directory on each export. Never merge a new selection with stale files.
export function exportSite(template, parent, bundle) {
  const html = inject(fs.readFileSync(path.join(template, 'index.html'), 'utf8'), bundle)
  fs.mkdirSync(parent, { recursive: true })
  const dir = path.join(
    parent,
    'PersonalBench-' +
      new Date().toISOString().replace(/[-:.]/g, '').slice(0, 15) +
      '-' +
      randomUUID().slice(0, 6),
  )
  const stage = dir + '.tmp'
  fs.mkdirSync(stage)
  fs.mkdirSync(path.join(stage, 'assets'))
  for (const name of fs.readdirSync(path.join(template, 'assets'))) {
    if (/^[\w-]+\.(css|js)$/.test(name) && html.includes('assets/' + name)) {
      fs.copyFileSync(path.join(template, 'assets', name), path.join(stage, 'assets', name))
    }
  }
  fs.copyFileSync(path.join(template, 'favicon.svg'), path.join(stage, 'favicon.svg'))
  if (fs.existsSync(path.join(template, 'notices.txt')))
    fs.copyFileSync(path.join(template, 'notices.txt'), path.join(stage, 'notices.txt'))
  store(path.join(stage, 'data/content.json'), bundle)
  fs.writeFileSync(path.join(stage, 'index.html'), html)
  fs.renameSync(stage, dir)
  return dir
}

import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import fs from 'node:fs'
import { catalog, project } from '../core/catalog.mjs'
import { inject } from '../core/export.mjs'
import { store } from '../core/io.mjs'

export async function render(mode, outDir, bundle) {
  await build({ mode, build: { outDir, emptyOutDir: true } })
  fs.copyFileSync('public/favicon.svg', outDir + '/favicon.svg')
  fs.copyFileSync('THIRD_PARTY_NOTICES.md', outDir + '/notices.txt')
  const file = outDir + '/index.html'
  // Classic deferred IIFE and relative assets also work from a double-clicked file.
  let html = fs
    .readFileSync(file, 'utf8')
    .replace(/<script type="module" /, '<script defer ')
    .replaceAll(' crossorigin', '')
    .replace(
      '<head>',
      `<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src data:; frame-src 'self' about: blob: data:; font-src 'self'; base-uri 'none'; form-action 'none'">`,
    )
  if (bundle) {
    store(outDir + '/data/content.json', bundle)
    html = inject(html, bundle)
  }
  fs.writeFileSync(file, html)
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  if (process.argv[2] === 'desktop') {
    await render('desktop', 'build/studio')
    await render('template', 'build/template')
  } else {
    const bundle = project(catalog(process.env.CONTENT_DIR))
    await render('public', 'dist', bundle)
    console.log('Public ·', bundle.tasks.length, 'tasks /', bundle.works.length, 'works')
  }
}

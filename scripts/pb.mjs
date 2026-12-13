import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { catalog, project } from '../core/catalog.mjs'

const args = process.argv.slice(2)
if (args[0] === 'validate') {
  const library = catalog(process.env.CONTENT_DIR)
  const output = project(library)
  console.log(
    '可见课题',
    library.tasks.length,
    '公开课题',
    output.tasks.length,
    '公开作品',
    output.works.length,
  )
} else {
  const electron = createRequire(import.meta.url)('electron')
  const cli = spawn(electron, ['.', '--pb-cli', ...args], { stdio: 'inherit', windowsHide: true })
  cli.on('exit', (code) => {
    process.exitCode = code ?? 1
  })
}

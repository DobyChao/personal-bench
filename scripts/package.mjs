import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import electron from 'electron'
import { brand } from './brand.mjs'
import { suite } from '../bench/suite.mjs'
import { digest } from '../core/io.mjs'

if (process.platform !== 'win32') throw Error('便携压缩包需要在 Windows 上构建')
const base = 'PersonalBench-win32-' + process.arch
const out = path.resolve('release', base)
const root = path.join(out, 'resources', 'app')
const distribution = path.dirname(electron)
if (fs.existsSync(out)) {
  if (!fs.existsSync(path.join(root, 'desktop/main.mjs')) || fs.lstatSync(out).isSymbolicLink())
    throw Error('拒绝覆盖陌生目录 ' + out)
  fs.rmSync(out, { recursive: true })
}
fs.cpSync(distribution, out, { recursive: true, filter: (name) => !name.endsWith('default_app.asar') })
fs.renameSync(path.join(out, 'electron.exe'), path.join(out, 'PersonalBench.exe'))
brand(path.join(out, 'PersonalBench.exe'), JSON.parse(fs.readFileSync('package.json', 'utf8')).version)
const allow = new Set([
  'core/catalog.mjs',
  'core/media.mjs',
  'core/guide.mjs',
  'core/studio.mjs',
  'core/verify.mjs',
  'core/io.mjs',
  'core/runner.mjs',
  'core/export.mjs',
  'desktop/main.mjs',
  'desktop/probe.mjs',
  'desktop/cli.mjs',
  'desktop/preload.cjs',
  'bench/reference.mjs',
  'bench/suite.mjs',
  'bench/evidence.json',
  ...suite.flatMap((t) => t.samples.map(([filename]) => 'bench/reference/' + filename)),
])
// Explicitly enumerate the application files. Never copy a checkout, content root, or profile.
for (const folder of [
  'core',
  'desktop',
  'bench',
  'bench/reference',
  'build/studio',
  'build/studio/assets',
  'build/template',
  'build/template/assets',
]) {
  fs.mkdirSync(path.join(root, folder), { recursive: true })
  for (const name of fs.readdirSync(folder, { withFileTypes: true })) {
    if (!name.isFile() || !/^[a-zA-Z0-9_-]+\.(?:mjs|cjs|js|html|css|md|json|svg|txt)$/.test(name.name))
      continue
    if (!folder.startsWith('build/') && !allow.has(folder + '/' + name.name)) continue
    fs.copyFileSync(path.join(folder, name.name), path.join(root, folder, name.name))
  }
}
fs.copyFileSync('package.json', path.join(root, 'package.json'))
if (fs.existsSync('THIRD_PARTY_NOTICES.md'))
  fs.copyFileSync('THIRD_PARTY_NOTICES.md', path.join(out, 'THIRD_PARTY_NOTICES.md'))
const zip = out + '.zip'
execFileSync('tar.exe', ['-a', '-cf', zip, '-C', path.dirname(out), base], { stdio: 'inherit' })
fs.writeFileSync(zip + '.sha256', digest(fs.readFileSync(zip)) + '  ' + path.basename(zip) + '\n')
console.log(zip)

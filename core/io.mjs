import fs from 'node:fs'
import path from 'node:path'
import { createHash, randomUUID } from 'node:crypto'

export const digest = (data) => createHash('sha256').update(data).digest('hex')
export const idPattern = /^[a-zA-Z0-9_-]{1,64}$/
export const limit = 512 * 1024
export function requireThat(ok, reason) {
  if (!ok) throw new Error(reason)
}

export function readFile(root, name, maximum = limit) {
  const full = path.resolve(root, name)
  const relative = path.relative(root, full)
  requireThat(relative && !relative.startsWith('..') && !path.isAbsolute(relative), '文件越界')
  let cursor = path.resolve(root)
  for (const step of relative.split(path.sep)) {
    cursor = path.join(cursor, step)
    requireThat(!fs.lstatSync(cursor).isSymbolicLink(), '不接受符号链接或目录联接')
  }
  const stat = fs.statSync(full)
  requireThat(
    stat.isFile() && stat.nlink === 1 && stat.size <= maximum,
    '需要普通文件且大小不得超过 ' + maximum + ' 字节',
  )
  return fs.readFileSync(full, 'utf8').replace(/^\uFEFF/, '')
}

export const json = (root, name) => JSON.parse(readFile(root, name, 32 * 1024 ** 2))
export function store(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = file + '.' + randomUUID() + '.tmp'
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), { mode: 0o600, flag: 'wx' })
  fs.renameSync(tmp, file)
}

export function files(root, folder) {
  const dir = path.join(root, folder)
  if (!fs.existsSync(dir)) return []
  requireThat(!fs.lstatSync(dir).isSymbolicLink(), '不接受链接目录')
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => json(root, path.join(folder, name)))
}

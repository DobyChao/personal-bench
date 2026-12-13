import fs from 'node:fs'
import path from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { active } from '../core/studio.mjs'

export async function runCLI(studio, [cmd, id, track = 'S', config]) {
  if (cmd === 'doctor') {
    const { tools, tasks } = studio.read()
    console.log(
      JSON.stringify(
        { tools, tasks: tasks.map((t) => t.key), home: studio.home, chromium: process.versions.chrome },
        null,
        2,
      ),
    )
    return 0
  }
  if (cmd === 'kit') {
    const task = studio.resolve(id + '/' + track)
    if (!task.prompt) throw Error('展示型课题无提示词')
    const folder = fs.mkdtempSync(path.join(process.cwd(), 'kit-'))
    fs.writeFileSync(path.join(folder, 'PROMPT.md'), task.prompt)
    console.log(folder)
    return 0
  }
  if (cmd === 'run') {
    const options = config
      ? JSON.parse(fs.readFileSync(config, 'utf8'))
      : { profiles: [{ adapter: 'reference' }] }
    const ids = studio.start({ ...options, key: id + '/' + track })
    process.once('SIGINT', () => studio.shutdown())
    while (ids.some((r) => active.includes(studio.get(r).phase))) await wait(50)
    for (const rid of ids) {
      const r = studio.get(rid)
      console.log(r.id, r.label, r.phase, r.error ?? r.reason ?? '')
    }
    return ids.every((r) => ['PASS', 'REVIEW'].includes(studio.get(r).phase)) ? 0 : 1
  }
  throw Error('pnpm pb doctor | validate | kit <id> [track] | run <id> [track] [profiles.json]')
}

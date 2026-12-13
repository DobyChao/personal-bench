import { app } from 'electron'
import fs from 'node:fs'
import { catalog, fingerprint } from '../core/catalog.mjs'
import { verify } from '../core/verify.mjs'
import { probe } from '../desktop/probe.mjs'
import assert from 'node:assert/strict'
app.on('window-all-closed', () => {})
app
  .whenReady()
  .then(async () => {
    const { tasks, works } = catalog()
    const evidence = {}
    for (const work of works) {
      const task = tasks.find((t) => t.key === work.key)
      const checks = await verify(task, work.body, probe)
      console.log(
        task.id,
        work.id,
        checks.length,
        'checks',
        checks.filter((c) => !c.pass),
      )
      assert.ok(checks.every((c) => c.pass))
      evidence[fingerprint(task, work.body)] = { checks }
      if (!process.argv.includes('--record'))
        assert.deepEqual(work.checks, checks, '验收记录与源码不匹配，请运行 pnpm evidence')
      const bad = await verify(task, task.kind === 'data' ? '{}' : '<div>bad</div>', probe)
      assert.ok(bad.some((c) => !c.pass))
    }
    const web = tasks[0]
    const errors = await verify(web, works[0].body + '<script>throw Error("bad")</script>', probe)
    assert.ok(errors.some((c) => !c.pass && c.label.includes('控制台')))
    if (process.argv.includes('--record'))
      fs.writeFileSync(
        new URL('../bench/evidence.json', import.meta.url),
        JSON.stringify(evidence, null, 2) + '\n',
      )
    app.exit(0)
  })
  .catch((e) => {
    console.error(e.stack?.slice(0, 500))
    app.exit(1)
  })

// End-to-end product test, targeting only the packaged client and its own offline export.
import { _electron as electron, chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import os from 'node:os'

const output = path.resolve('test-results')
fs.mkdirSync(output, { recursive: true })
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'pb-smoke-'))
const bin =
  process.env.PB_EXE || path.resolve('release/PersonalBench-win32-' + process.arch + '/PersonalBench.exe')
const env = { ...process.env, PB_HOME: home }
delete env.CONTENT_DIR
delete env.ELECTRON_RUN_AS_NODE
if (process.env.PB_EXE) assert.ok(fs.existsSync(bin), 'explicit packaged executable does not exist')
const target =
  fs.existsSync(bin) && !process.argv.includes('--dev') ? { executablePath: bin, args: [] } : { args: ['.'] }
const errors = []
let client, site
const click = (r, name) => r.getByRole('button', { name, exact: true }).click()
const nav = (p, name) =>
  p.getByRole('navigation', { name: '主导航' }).getByRole('link', { name, exact: true }).click()
const topic = (p, name) => p.getByRole('navigation', { name: '课题内容' }).getByRole('link', { name }).click()
const wait = (r, txt) => r.getByText(txt, { exact: true }).first().waitFor()
const shot = (p, name) =>
  p.screenshot({ path: path.join(output, name + '.png'), fullPage: true, animations: 'disabled' })
const open = async () => {
  client = await electron.launch({ ...target, env, timeout: 20000 })
  const p = await client.firstWindow({ timeout: 16000 })
  p.on('pageerror', (err) => errors.push(err.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 120))
  })
  p.setDefaultTimeout(7000)
  await wait(p, '新建课题')
  return p
}
async function startup() {
  let p = await open()
  await shot(p, 'studio')
  assert.equal(await p.locator('header nav a').count(), 4)
  await nav(p, '工作区管理')
  await wait(p, '本机 CLI')
  await wait(p, '外挂内容仓')
  await nav(p, '评测总览')
  console.log('Desktop loaded', target.executablePath ?? 'source')
  await click(p, '运行评测')
  await click(p, '添加组合')
  await shot(p, 'matrix')
  await click(p, '开始运行')
  const dialog = p.getByRole('dialog')
  await wait(dialog, '验收通过')
  await dialog.getByRole('button', { name: /组合 2/ }).click()
  await wait(dialog, '验收通过')
  await shot(p, 'run')
  await click(dialog, '查看作品')
  await wait(p, '自动验收')
  await click(p, '加载预览')
  const frame = p.frameLocator('iframe')
  await frame.getByRole('button', { name: /雪峰/ }).click()
  await frame.getByText(/12\.4 km/).waitFor()
  await shot(p, 'work')
  await click(p, '写评审')
  await dialog.getByLabel('评委名称').fill('PRIVATE_REVIEWER')
  await dialog.getByLabel('评分标准').fill('内部检查')
  await dialog.getByLabel('分数').fill('0')
  await click(dialog, '保存评审')
  await dialog.getByText(/零分必须/).waitFor()
  await dialog.getByLabel('评语').fill('PRIVATE_NOTE')
  await click(dialog, '保存评审')
  await wait(p, 'PRIVATE_NOTE')
  await click(p, '写评审')
  await dialog.getByLabel('评委名称').fill('公开复核')
  await dialog.getByLabel('评分标准').fill('流程测试，仅供验收')
  await dialog.getByLabel('评语').fill('可见说明')
  await dialog.locator('.criteria summary').click()
  await dialog.locator('input[name="mark-0"]').fill('0')
  await click(dialog, '保存评审')
  await dialog.getByText(/维度零分/).waitFor()
  await dialog.locator('input[name="detail-0"]').fill('验收测试，分项原因')
  await dialog.getByRole('checkbox').check()
  await click(dialog, '保存评审')
  await wait(p, '可见说明')
  await topic(p, '评测结果')
  await p.locator('.result-judges select').first().selectOption('公开复核')
  await wait(p, '可见说明')
  await nav(p, '运行中心')
  await click(p, '待评审')
  assert.equal(await p.locator('.history').count(), 1)
  await p.locator('.history a').click()
  await wait(p, '自动验收')
  await click(p, '导出站点')
  await dialog.getByRole('checkbox', { name: /PB02/ }).uncheck()
  await dialog.getByRole('checkbox', { name: /^参考实现 2/ }).check()
  await dialog.getByRole('button', { name: /导出站点/ }).click()
  await dialog.getByText(/已导出 5 道课题/).waitFor()
  const dir = await dialog.locator('.path').innerText()
  const files = fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
  for (const f of files) {
    const data = fs.readFileSync(path.join(f.parentPath, f.name), 'utf8')
    assert.doesNotMatch(
      data,
      /PRIVATE_|PB02|黑胶唱片收藏架|stdout\.log|pb\.request|withheld|新建课题|本地工作台|收录作品|运行评测|工作区管理|运行中心|写评审|导出站点|local-workspace/,
    )
  }
  await click(p, '关闭')
  console.log('Matrix, interactive artifact, review and static export passed')
  await click(p, '新建课题')
  for (const [k, v] of [
    ['编号', 'EX1'],
    ['课题名称', '自定义题目'],
    ['一句话简介', '自定义验收'],
    ['发给模型', '输出 JSON'],
    ['文件必须包含', 'evidence'],
  ]) {
    await dialog.getByLabel(k).fill(v)
  }
  await dialog.getByLabel('交付类型').selectOption('data')
  await click(dialog, '保存到本地')
  await click(p, '收录作品')
  await dialog.getByLabel('作品名称').fill('无效收录')
  await dialog.getByLabel('交付正文').fill('{}')
  await click(dialog, '收录并验收')
  await wait(dialog, '验收未通过')
  await click(dialog, '查看作品')
  await wait(p, '包含指定文本 evidence')
  const imageNames = ['1.png', '2.png']
  for (const [i, name] of imageNames.entries()) {
    fs.writeFileSync(path.join(home, name), await p.locator('.railArt').nth(i).screenshot())
  }
  for (const label of ['验收图序甲', '验收图序乙']) {
    await click(p, '收录作品')
    await dialog.getByLabel('作品名称').fill(label)
    await click(dialog, '图片、图序或视频')
    await dialog.locator('.mediaPicker input').setInputFiles(imageNames.map((n) => path.join(home, n)))
    await click(dialog, '收录并验收')
    await wait(dialog, '待人工复核')
    await click(dialog, '查看作品')
    await p.getByAltText('图序第 1 张').waitFor()
  }
  await topic(p, '评测结果')
  for (const label of ['验收图序乙', '验收图序甲']) await p.getByLabel('选择对比 ' + label).check()
  await click(p, '对比所选 2 / 2')
  await click(p, '下一张')
  assert.equal(await p.getByAltText('图序第 2 张').count(), 2)
  await click(p, '拉帘')
  await click(p, '上一张')
  assert.equal(await p.getByAltText('图序第 1 张').count(), 2)
  console.log('Two image sequences imported, paired and synchronized')
  await client.close()
  p = await open()
  await nav(p, '课题库')
  await p.getByRole('link', { name: /EX1/ }).click()
  await wait(p, '无效收录')
  if (process.env.PB_MATRIX) {
    const matrix = JSON.parse(fs.readFileSync(process.env.PB_MATRIX, 'utf8'))
    await nav(p, '课题库')
    await p.getByRole('link', { name: /PB06/ }).click()
    await click(p, '运行评测')
    const config = p.getByRole('dialog')
    for (const [i, profile] of matrix.profiles.entries()) {
      if (i) await click(config, '添加组合')
      const row = config.locator('.profile').nth(i)
      await row.getByLabel('运行器').selectOption('custom')
      await row.getByLabel('请求模型').fill(profile.model)
      await row.getByLabel('可执行文件绝对路径').fill(profile.bin)
      await row.getByLabel('参数 · JSON 数组').fill(JSON.stringify(profile.args))
      await row.getByRole('checkbox').check()
    }
    await click(config, '开始运行')
    for (const i of [1, 2]) {
      await config
        .getByRole('button', { name: new RegExp('组合 ' + i + ' 验收(未)?通过') })
        .click({ timeout: 90000 })
      await config.locator('code.path').waitFor()
    }
    await click(config, '关闭')
    await click(p, '运行评测')
    await click(config, '载入上次运行设置')
    await config.locator('.profile').nth(1).waitFor()
    assert.equal(
      await config.locator('.profile').nth(1).getByLabel('请求模型').inputValue(),
      matrix.profiles[1].model,
    )
    await click(config, '关闭')
    console.log('Local inference: two executable profiles completed and restored')
  }
  console.log('Local BYOT, negative verification and restart passed')
  await client.close()
  return dir
}
async function checkSite(dir) {
  const browser = await chromium.launch({ channel: process.env.PB_CHANNEL || 'msedge', headless: true })
  try {
    site = await browser.newPage({ viewport: { width: 1440, height: 980 } })
    site.on('pageerror', (err) => errors.push(err.message))
    site.setDefaultTimeout(5000)
    await site.goto(pathToFileURL(path.join(dir, 'index.html')).href)
    await wait(site, '全部课题')
    assert.equal(await site.getByText('新建课题').count(), 0)
    assert.deepEqual(await site.locator('.top nav a').allTextContents(), ['评测总览', '课题库'])
    assert.equal(await site.evaluate(() => typeof window.pb), 'undefined')
    await site.getByRole('link', { name: '查看作品' }).click()
    await site.getByRole('link', { name: /参考实现 2/ }).click()
    await wait(site, '可见说明')
    await site.getByText(/验收测试，分项原因/).waitFor()
    await topic(site, '评测结果')
    await wait(site, '可见说明')
    await site.getByLabel('选择对比 参考实现 2').check()
    await site.getByLabel('选择对比 野外笔记').check()
    await click(site, '对比所选 2 / 2')
    assert.ok(site.url().includes('/topics/PB01/S/compare?'))
    assert.equal(await site.getByLabel('作品 B').inputValue(), 'sample-1')
    assert.equal(await site.getByLabel('选择对比课题').count(), 0)
    await click(site, '随机盲看')
    assert.equal(await site.locator('.report').count(), 0)
    await site.getByText('选择此作品并揭晓').first().click()
    await click(site, '拉帘')
    await site.getByRole('slider').press('ArrowRight')
    assert.equal(await site.getByRole('slider').inputValue(), '51')
    await site.goto(pathToFileURL(path.resolve('dist/index.html')).href)
    await wait(site, '全部课题')
    await shot(site, 'public')
    await nav(site, '课题库')
    await shot(site, 'catalog')
    await site.getByRole('searchbox').fill('预订')
    assert.equal(await site.locator('.card').count(), 1)
    await site.locator('.card').click()
    await site.locator('.exhibit').click()
    const service = site.frameLocator('iframe')
    await click(service, 'POST 预订')
    await service.getByText(/201/).waitFor()
    await click(service, 'GET 列表')
    await service.getByText(/200.*room/).waitFor()

    await site.locator('.railItems a').first().click()
    await site.locator('.exhibit').first().waitFor()
    const grip = site.getByRole('separator', { name: '课题索引宽度' })
    await grip.press('ArrowRight')
    assert.equal(await grip.getAttribute('aria-valuenow'), '242')
    await grip.press('ArrowLeft')
    await click(site, '收起课题索引')
    await site.reload()
    await click(site, '展开课题索引')
    await topic(site, '题面与复现')
    await wait(site, '复制提示词')
    await topic(site, '评测结果')
    await site.getByLabel('仅看差异').check()
    await wait(site, '各作品的逐项验收结果一致。')
    await click(site, '对比作品')
    await site.locator('.compareContent').waitFor()
    await site.locator('.railItems a').nth(1).click()
    await topic(site, '作品对比')
    await site.getByText(/需要至少两件/).waitFor()
    const url = pathToFileURL(path.resolve('dist/index.html')).href
    await site.goto(url + '#/compare/PB01/S')
    await site.waitForURL(url + '#/topics/PB01/S/compare')
    for (const page of ['runs', 'workspace']) {
      await site.goto(url + '#/' + page)
      await site.locator('.overview').waitFor()
      assert.doesNotMatch(await site.locator('body').innerText(), /运行中心|工作区管理|导出站点/)
    }
    const { preview } = await import('vite')
    const server = await preview({
      configFile: false,
      base: '/personal-bench/',
      preview: { host: '127.0.0.1', port: 0, open: false },
    })
    try {
      const base = 'http://127.0.0.1:' + server.httpServer.address().port + '/personal-bench/'
      await site.goto(base + '#/topics/PB01/S/compare')
      await site.locator('.selectPair').waitFor()
      await click(site, '交换')
      await site.reload()
      await site.locator('.selectPair').waitFor()
      assert.equal(await site.getByLabel('作品 A').inputValue(), 'sample-1')
      await site.getByLabel('界面配色').selectOption('松林')
      await site.reload()
      await site.waitForSelector('html[data-theme="松林"]')
      await click(site, '随机盲看')
      await click(site, '结束盲看')
      assert.equal(await site.evaluate(() => typeof window.pb), 'undefined')
      console.log('HTTP subpath, direct links, pair and color preference restoration passed')
    } finally {
      await server.close()
    }
    const cases = [
      ['/', '.overview', 'home'],
      ['/topics', '.catalog', 'catalog'],
      ['/topics/PB01/S', '.exhibit', 'exhibition'],
      ['/topics/PB01/S/results', '.pb-results', 'results'],
      ['/topics/PB01/S/guide', '.topic-guide', 'guide'],
      ['/topics/PB01/S/compare', '.pair', 'compare'],
      ['/topics/PB01/S/work/sample-0', '.viewer', 'detail'],
      ['/topics/PB04/S/work/sample-0', '.viewer', 'service'],
      ['/topics/PB06/S/work/sample-0', '.viewer', 'plan'],
    ]
    for (const width of [1440, 1024, 820, 390, 360, 320]) {
      await site.setViewportSize({ width, height: 844 })
      for (const [route, selector, name] of cases) {
        await site.goto(url + '#' + route)
        await site.waitForFunction((expected) => location.hash === '#' + expected, route)
        await site.locator(selector).first().waitFor()
        if (route.includes('work')) await site.locator('.picks .selected[href="#' + route + '"]').waitFor()
        const sizes = await site.evaluate(() => [document.documentElement.scrollWidth, innerWidth])
        assert.ok(sizes[0] <= sizes[1], route + ': ' + sizes.join('/'))
        if (width === 390) await shot(site, name === 'home' ? 'mobile' : 'mobile-' + name)
        if (width === 1440) await shot(site, name)
      }
    }
    console.log(
      'Standalone file, interactive service, blind choice, curtain, scoped navigation, results, guide and 54 responsive layouts passed',
    )
  } catch (error) {
    if (site) {
      console.log((await site.locator('body').innerText()).slice(-520))
      await shot(site, 'public-failure')
    }
    throw error
  } finally {
    await browser.close()
  }
}

try {
  const dir = await startup()
  await checkSite(dir)
  assert.deepEqual(errors, [])
} catch (e) {
  const p = client?.windows().find((p) => !p.isClosed())
  if (p) {
    console.log((await p.locator('body').innerText()).slice(-600))
    await shot(p, 'failure')
  }
  throw e
} finally {
  if (client?.windows().length) await client.close()
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 4 })
}

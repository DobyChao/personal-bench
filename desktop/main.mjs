import { app, BrowserWindow, dialog, ipcMain, shell, session } from 'electron'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { Studio } from '../core/studio.mjs'
import { json, store, digest, requireThat } from '../core/io.mjs'
import { exportSite } from '../core/export.mjs'
import { restrict, probe } from './probe.mjs'

const home = path.resolve(process.env.PB_HOME || path.join(app.getPath('appData'), 'PersonalBench'))
const root = fileURLToPath(new URL('../', import.meta.url))
app.setPath('userData', path.join(home, 'shell'))
app.setName('PersonalBench')
const cli = process.argv.indexOf('--pb-cli')
let win,
  studio,
  lastExport,
  quitting = false
const profileFile = path.join(home, 'source.json')

function workspace(dir) {
  const location = dir ? path.resolve(dir) : null
  const profile = location ? digest(fs.realpathSync(location)).slice(0, 24) : 'default'
  return new Studio({
    home: path.join(home, 'workspaces', profile),
    contentDir: location,
    probe,
    notify(event) {
      if (cli >= 0 && event.entry) process.stdout.write(event.entry)
      if (win && !win.isDestroyed()) win.webContents.send('pb:event', event)
    },
  })
}

function openStudio() {
  const dir = process.env.CONTENT_DIR || (fs.existsSync(profileFile) ? json(home, 'source.json').dir : null)
  let warning
  try {
    studio = workspace(dir)
  } catch (e) {
    if (!dir) throw e
    warning = '无法载入外挂内容，已切回内置题库。' + e.message
    studio = workspace()
  }
  const ses = session.defaultSession
  restrict(ses)
  const folder = path.join(root, 'build', 'studio')
  ses.webRequest.onBeforeRequest((details, cb) => {
    let allow = false
    try {
      const url = new URL(details.url)
      allow =
        (url.protocol === 'file:' && fileURLToPath(url).startsWith(folder + path.sep)) ||
        (url.protocol === 'data:' && ['image', 'media'].includes(details.resourceType))
    } catch {}
    cb({ cancel: !allow })
  })
  win = new BrowserWindow({
    title: 'PersonalBench',
    width: 1360,
    height: 925,
    minWidth: 820,
    minHeight: 580,
    show: false,
    backgroundColor: '#faf9f6',
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      sandbox: true,
      contextIsolation: true,
      webSecurity: true,
      webviewTag: false,
      preload: path.join(root, 'desktop', 'preload.cjs'),
    },
  })
  win.removeMenu()
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  win.webContents.on('will-frame-navigate', (e) => {
    if (!e.isMainFrame && e.url !== 'about:srcdoc') e.preventDefault()
  })
  win.once('ready-to-show', () => win.show())
  win.on('close', (event) => {
    if (!quitting && (studio.running.size || studio.queue.length)) {
      event.preventDefault()
      const choice = dialog.showMessageBoxSync(win, {
        type: 'question',
        message: '仍有评测在运行。停止并退出？',
        buttons: ['继续运行', '停止并退出'],
        cancelId: 0,
      })
      if (choice === 1) {
        quitting = true
        studio.shutdown()
        const timer = setInterval(() => {
          if (!studio.running.size) {
            clearInterval(timer)
            app.quit()
          }
        }, 100)
      }
    }
  })
  ipcMain.handle('pb:request', async (event, action, payload) => {
    requireThat(
      event.sender === win.webContents && event.senderFrame === win.webContents.mainFrame,
      '请求来源无效',
    )
    switch (action) {
      case 'catalog':
        return { ...studio.read(), warning }
      case 'task':
        return studio.addTask(payload)
      case 'start':
        return studio.start(payload)
      case 'previous':
        return studio.previous(payload)
      case 'submit':
        return studio.submit(payload)
      case 'inspect':
        return studio.inspect(payload)
      case 'cancel':
        return studio.cancel(payload)
      case 'review':
        return studio.judge(payload)
      case 'folder': {
        const target = payload === 'export' ? lastExport : studio.home
        requireThat(target, '请先导出')
        fs.mkdirSync(target, { recursive: true })
        const error = await shell.openPath(target)
        if (error) throw Error(error)
        return
      }
      case 'binary': {
        const result = await dialog.showOpenDialog(win, { title: '选择本地 CLI', properties: ['openFile'] })
        return result.filePaths[0] ?? null
      }
      case 'source': {
        requireThat(!studio.running.size && !studio.queue.length, '请等待所有运行结束再切换')
        requireThat(!process.env.CONTENT_DIR, '请先移除启动环境中的 CONTENT_DIR 再切换')
        let selected = null
        if (payload === 'pick') {
          const result = await dialog.showOpenDialog(win, {
            title: '选择含 data/topics.json 的内容仓根目录',
            properties: ['openDirectory'],
          })
          if (result.canceled) return false
          selected = result.filePaths[0]
        }
        const next = workspace(selected)
        store(profileFile, { dir: selected })
        studio = next
        warning = null
        return true
      }
      case 'export': {
        requireThat(Array.isArray(payload?.tasks) && Array.isArray(payload?.works), '必须明确选择导出范围')
        const data = studio.publish(payload)
        lastExport = exportSite(path.join(root, 'build', 'template'), path.join(home, 'exports'), data)
        return { dir: lastExport, tasks: data.tasks.length, works: data.works.length }
      }
      default:
        throw Error('无效操作')
    }
  })
  win.loadFile(path.join(folder, 'index.html')).catch((e) => {
    dialog.showErrorBox('工作台加载失败', e.message)
    app.exit(1)
  })
}

app.on('window-all-closed', () => {
  if (cli < 0) app.quit()
})
if (!app.requestSingleInstanceLock()) {
  console.error('此工作区已打开，请先关闭客户端或另设 PB_HOME')
  app.exit(1)
} else {
  app.on('second-instance', () => {
    if (win) {
      win.restore()
      win.show()
      win.focus()
    }
  })
  app
    .whenReady()
    .then(async () => {
      if (cli < 0) return openStudio()
      const { runCLI } = await import('./cli.mjs')
      studio = workspace(process.env.CONTENT_DIR)
      const status = await runCLI(studio, process.argv.slice(cli + 1))
      app.exit(status)
    })
    .catch((err) => {
      console.error(err.message)
      if (cli < 0) dialog.showErrorBox('启动失败', err.message)
      app.exit(1)
    })
}

const { contextBridge, ipcRenderer } = require('electron')
if (process.isMainFrame) {
  contextBridge.exposeInMainWorld('pb', {
    request: (name, payload) => ipcRenderer.invoke('pb:request', name, payload),
    subscribe: (callback) => {
      const listener = (_, event) => callback(event)
      ipcRenderer.on('pb:event', listener)
      return () => ipcRenderer.removeListener('pb:event', listener)
    },
  })
}

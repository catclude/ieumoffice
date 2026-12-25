import { ipcRenderer } from 'electron'
import { OPEN_TEXT_CHANNELS, type OpenTextBridge, type OpenTextRequest } from './open-text-edit'

export function openTextEditBridge(): OpenTextBridge {
  return {
    onRequest: (handler) => {
      const listener = (_event: unknown, request: OpenTextRequest) => handler(request)
      ipcRenderer.on(OPEN_TEXT_CHANNELS.request, listener)
      return () => ipcRenderer.removeListener(OPEN_TEXT_CHANNELS.request, listener)
    },
    reply: (reply) => ipcRenderer.send(OPEN_TEXT_CHANNELS.reply, reply),
  }
}

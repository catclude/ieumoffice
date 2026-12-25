import { randomUUID } from 'node:crypto'
import { ipcMain, type WebContents } from 'electron'
import {
  OPEN_TEXT_CHANNELS,
  type OpenTextEdit,
  type OpenTextReply,
  type OpenTextRequest,
  type OpenTextSnapshot,
} from '@genoffice/electron-utils/open-text-edit'

const pending = new Map<string, { wcId: number; settle: (reply: OpenTextReply) => void }>()
let listening = false

/** Sender-bound, correlated replies. Reads retry; a mutation is sent exactly once. */
export function queryOpenText(
  contents: WebContents,
  input: { action: 'read' } | { action: 'apply'; revision: string; edits: OpenTextEdit[] },
): Promise<OpenTextSnapshot | { applied: number }> {
  if (!listening) {
    listening = true
    ipcMain.on(OPEN_TEXT_CHANNELS.reply, (event, reply: OpenTextReply) => {
      if (!reply || typeof reply !== 'object' || typeof reply.id !== 'string') return
      const waiter = pending.get(reply.id)
      if (waiter?.wcId === event.sender.id) waiter.settle(reply)
    })
  }
  if (contents.isDestroyed()) return Promise.reject(new Error('the document is no longer open'))
  const request: OpenTextRequest = { ...input, id: randomUUID(), expires: Date.now() + 30_000 }
  return new Promise((resolve, reject) => {
    const finish = (error?: string, result?: OpenTextSnapshot | { applied: number }) => {
      if (!pending.delete(request.id)) return
      clearInterval(watch)
      clearTimeout(timer)
      contents.removeListener('did-start-navigation', navigating)
      if (error) reject(new Error(error))
      else resolve(result!)
    }
    const navigating = (_e: unknown, _url: string, inPlace: boolean, mainFrame: boolean) => {
      if (mainFrame && !inPlace) finish('the document reloaded; read_open_text again')
    }
    const send = () => {
      try {
        contents.send(OPEN_TEXT_CHANNELS.request, request)
      } catch (error) {
        finish(String(error))
      }
    }
    const watch = setInterval(() => {
      if (contents.isDestroyed()) finish('the document is no longer open')
      else if (input.action === 'read') send()
    }, 250)
    const timer = setTimeout(
      () =>
        finish(
          input.action === 'apply'
            ? 'text edit timed out; the outcome is unknown: read_open_text before retrying'
            : 'timed out reading the editor',
        ),
      30_000,
    )
    pending.set(request.id, {
      wcId: contents.id,
      settle: (reply) => {
        if (reply.ok === false) finish(String(reply.error))
        else if (
          reply.ok === true &&
          reply.result &&
          typeof reply.result === 'object' &&
          ((input.action === 'read' &&
            'content' in reply.result &&
            typeof reply.result.content === 'string' &&
            typeof reply.result.revision === 'string') ||
            (input.action === 'apply' &&
              'applied' in reply.result &&
              Number.isInteger(reply.result.applied)))
        )
          finish(undefined, reply.result)
      },
    })
    contents.on('did-start-navigation', navigating)
    send()
  })
}

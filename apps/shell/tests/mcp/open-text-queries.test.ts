import { EventEmitter } from 'node:events'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  OPEN_TEXT_CHANNELS,
  type OpenTextReply,
  type OpenTextRequest,
} from '@genoffice/electron-utils/open-text-edit'

const { ipc } = vi.hoisted(() => ({
  ipc: new Map<string, (event: { sender: { id: number } }, reply: OpenTextReply) => void>(),
}))
vi.mock('electron', () => ({
  ipcMain: { on: (channel: string, fn: never) => ipc.set(channel, fn) },
}))
import { queryOpenText } from '../../src/main/mcp/open-text-queries'

class Contents extends EventEmitter {
  id = 10
  destroyed = false
  requests: OpenTextRequest[] = []
  isDestroyed() {
    return this.destroyed
  }
  send(_channel: string, request: OpenTextRequest) {
    this.requests.push(request)
  }
  reply(reply: OpenTextReply, sender = this.id) {
    ipc.get(OPEN_TEXT_CHANNELS.reply)!({ sender: { id: sender } }, reply)
  }
}

afterEach(() => vi.useRealTimers())

describe('live editor query protocol', () => {
  it('ignores replies from another renderer and old request IDs', async () => {
    const contents = new Contents()
    const read = queryOpenText(contents as never, { action: 'read' })
    const id = contents.requests[0]!.id
    const result = { revision: 'r', content: 'draft' }
    contents.reply({ id, ok: true, result }, 11)
    contents.reply({ id: 'old', ok: true, result })
    contents.reply({ id, ok: true, result: 7 } as never)
    contents.reply({ id, ok: true, result })
    expect(await read).toEqual(result)
    expect(contents.listenerCount('did-start-navigation')).toBe(0)
  })

  it('retries reads with the same id but never sends a mutation twice', async () => {
    vi.useFakeTimers()
    const contents = new Contents()
    const read = queryOpenText(contents as never, { action: 'read' })
    await vi.advanceTimersByTimeAsync(750)
    expect(new Set(contents.requests.map((r) => r.id)).size).toBe(1)
    expect(contents.requests).toHaveLength(4)
    contents.reply({
      id: contents.requests[0]!.id,
      ok: true,
      result: { revision: 'r', content: 'draft' },
    })
    await read
    contents.requests = []
    const apply = queryOpenText(contents as never, {
      action: 'apply',
      revision: 'r',
      edits: [{ op: 'replace_text', find: 'draft', text: 'new' }],
    })
    const refusal = expect(apply).rejects.toThrow('outcome is unknown')
    await vi.advanceTimersByTimeAsync(30_000)
    await refusal
    expect(contents.requests).toHaveLength(1)
    expect(vi.getTimerCount()).toBe(0)
    contents.reply({ id: contents.requests[0]!.id, ok: true, result: { applied: 1 } })
  })

  it('rejects a reloaded view and clears its pending requests', async () => {
    const contents = new Contents()
    const read = queryOpenText(contents as never, { action: 'read' })
    contents.emit('did-start-navigation', {}, 'url', false, true)
    await expect(read).rejects.toThrow('reloaded')
    expect(contents.listenerCount('did-start-navigation')).toBe(0)
  })
})

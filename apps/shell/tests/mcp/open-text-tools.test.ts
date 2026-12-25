import { describe, expect, it, vi } from 'vitest'
import type { OpenDocumentTab } from '../../src/shared/tabs-api'
import { createOpenDocumentsControl } from '../../src/main/mcp/open-documents-bridge'
import { createOpenTextTools } from '../../src/main/mcp/tools/open-text-tools'

const tab = (id: string, kind: OpenDocumentTab['kind'], filePath?: string) =>
  ({ id, kind, title: id, filePath, dirty: true, active: false }) as OpenDocumentTab

describe('open text tool routing', () => {
  it('routes id/path reads and writes to the live view and reveals the target', async () => {
    const read = vi.fn(async () => ({ revision: 'r', content: 'unsaved' }))
    const apply = vi.fn(async () => ({ applied: 1 }))
    const activate = vi.fn()
    const contents = { id: 12, isDestroyed: () => false }
    const control = createOpenDocumentsControl({
      list: async () => [
        tab('md', 'markdown', 'C:/notes/a.md'),
        tab('hwp', 'hwp', 'C:/notes/a.hwpx'),
      ],
      webContentsFor: () => contents as never,
      closeTab: () => true,
      defaultSaveDir: () => '',
      openText: { read, apply },
      activate,
    })
    const [reader, writer] = createOpenTextTools(control)
    expect(await reader!.handler({ document: 'C:/notes/a.md' })).toMatchObject({
      id: 'md',
      content: 'unsaved',
      revision: 'r',
    })
    const edits = [{ op: 'replace_text', find: 'unsaved', text: 'new' }]
    await writer!.handler({ document: 'hwp', revision: 'r', edits })
    expect(apply).toHaveBeenCalledWith(contents, 'r', edits)
    expect(activate).toHaveBeenCalledWith('hwp')
  })

  it('refuses wrong, closed, ambiguous-path and plain-text tabs without a write', async () => {
    const applyText = vi.fn()
    const control = {
      list: async () => [
        tab('one', 'markdown', 'C:/a.md'),
        tab('two', 'markdown', 'C:/a.md'),
        tab('word', 'docs'),
        tab('txt', 'markdown', 'C:/a.txt'),
      ],
      read: vi.fn(),
      save: vi.fn(),
      close: vi.fn(),
      readText: vi.fn(),
      applyText,
    }
    const [, writer] = createOpenTextTools(control)
    for (const document of ['missing', 'word', 'txt', 'C:/a.md']) {
      await expect(
        writer!.handler({
          document,
          revision: 'r',
          edits: [{ op: 'replace_text', find: 'a', text: 'b' }],
        }),
      ).rejects.toThrow()
    }
    expect(applyText).not.toHaveBeenCalled()
  })

  it.each(['hwp', 'hwpx'])('saves an open .%s through its own save bridge', async (extension) => {
    const doc = tab('hangul', 'hwp', `C:/a.${extension}`)
    const save = vi.fn(async () => {})
    const contents = { id: 12, isDestroyed: () => false }
    const control = createOpenDocumentsControl({
      list: async () => [doc],
      webContentsFor: () => contents as never,
      closeTab: () => true,
      defaultSaveDir: () => '',
      hwp: { read: async () => '', save },
    })
    expect(await control.save(doc)).toEqual({ savedPath: doc.filePath })
    expect(save).toHaveBeenCalledWith(contents, doc.filePath)
  })
})

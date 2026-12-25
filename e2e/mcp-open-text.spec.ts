import { test, expect, type Page } from '@playwright/test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { readFileSync } from 'node:fs'
import { mkdtemp, writeFile, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { freeMcpPort, hardKill, launchShell, waitForPageWithUrl } from './helpers'

type Studio = {
  automation: {
    unregisterCommand?(id: string): void
    registerCommand(command: {
      id: string
      label: string
      execute(services: {
        wasm: {
          getParagraphLength(sec: number, para: number): number
          getParagraphCount(sec: number): number
          getTextRange(sec: number, para: number, start: number, length: number): string
        }
        getInputHandler(): { cursor: { moveTo(pos: object): void } }
      }): void
    }): void
    execute(id: string): unknown
  }
}

for (const format of ['md', 'hwp', 'hwpx'] as const) {
  test(`MCP edits the live ${format} draft, Undo, save and reopen`, async () => {
    const testInfo = test.info()
    test.setTimeout(180_000)
    const dir = await mkdtemp(join(tmpdir(), 'ieum-open-text-'))
    const file = join(dir, `live.${format}`)
    if (format === 'md') {
      await writeFile(
        file,
        '# Alpha draft\n\nPreserved **bold** paragraph\n\n| A | B |\n| --- | --- |\n| kept | cell |\n',
      )
    } else {
      const core = await import('@rhwp/core')
      await core.default({
        module_or_path: readFileSync(join(__dirname, '..', 'vendor', 'rhwp-core', 'rhwp_bg.wasm')),
      })
      const doc = core.HwpDocument.createEmpty()
      doc.createBlankDocument()
      doc.insertText(0, 0, 0, 'Alpha draft')
      doc.splitParagraph(0, 0, 11)
      doc.insertText(0, 1, 0, 'Preserved paragraph')
      doc.splitParagraph(0, 1, 19)
      doc.pasteHtml(0, 2, 0, '<table><tr><td>kept</td><td>cell</td></tr></table>')
      await writeFile(file, format === 'hwp' ? doc.exportHwp() : doc.exportHwpx())
      doc.free()
    }
    const diskBefore = await readFile(file)
    const port = await freeMcpPort()
    const launched = await launchShell({
      onboardingSeen: true,
      recordVideo: false,
      videoDir: 'mcp-open-text',
      openFile: file,
      settings: { mcpEnabled: true, mcpPort: port, autoSave: false },
    })
    const client = new Client({ name: 'open-text-test', version: '1' })
    const call = async (name: string, args: Record<string, unknown>) => {
      const result = await client.callTool({ name, arguments: args })
      const text = (result.content as Array<{ text?: string }>)
        .map((part) => part.text ?? '')
        .join('')
      if (result.isError) throw new Error(text)
      return JSON.parse(text)
    }
    try {
      await expect
        .poll(
          async () =>
            fetch(`http://127.0.0.1:${port}/health`)
              .then((r) => r.ok)
              .catch(() => false),
          { timeout: 30_000 },
        )
        .toBe(true)
      await client.connect(
        new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp`)),
      )
      let page = await waitForPageWithUrl(
        launched.app,
        format === 'md' ? '://markdown/' : '://hwp/',
      )
      const ready = async (surface: Page) => {
        if (format === 'md') await expect(surface.locator('.doc-editor')).toBeVisible()
        else await surface.waitForSelector('.hwp-app[data-phase="ready"]', { timeout: 60_000 })
      }
      await ready(page)
      const studio = () => page.frames().find((frame) => frame.url().includes('/studio/'))!
      const typeUser = async () => {
        if (format === 'md') {
          await page.locator('.doc-editor').click()
          await page.keyboard.press('Control+Home')
          await page.keyboard.press('End')
        } else {
          const frame = studio()
          await frame
            .locator('#scroll-content canvas')
            .first()
            .click({ position: { x: 200, y: 80 } })
          await frame.evaluate(() => {
            const scope = window as unknown as { rhwpStudio: Studio }
            scope.rhwpStudio.automation.unregisterCommand?.('ext:e2e-open-text-caret')
            scope.rhwpStudio.automation.registerCommand({
              id: 'ext:e2e-open-text-caret',
              label: 'Move the test caret',
              execute: (services) =>
                services.getInputHandler().cursor.moveTo({
                  sectionIndex: 0,
                  paragraphIndex: 0,
                  charOffset: services.wasm.getParagraphLength(0, 0),
                }),
            })
            scope.rhwpStudio.automation.execute('ext:e2e-open-text-caret')
          })
        }
        await page.keyboard.type(' user')
      }
      const uiText = async () =>
        format === 'md'
          ? page.locator('.doc-editor').innerText()
          : studio().evaluate(() => {
              const scope = window as unknown as { rhwpStudio: Studio; probe?: string }
              scope.rhwpStudio.automation.unregisterCommand?.('ext:e2e-open-text-read')
              scope.rhwpStudio.automation.registerCommand({
                id: 'ext:e2e-open-text-read',
                label: 'Read the test editor',
                execute: (services) => {
                  const lines: string[] = []
                  for (let para = 0; para < services.wasm.getParagraphCount(0); para++) {
                    lines.push(
                      services.wasm.getTextRange(
                        0,
                        para,
                        0,
                        services.wasm.getParagraphLength(0, para),
                      ),
                    )
                  }
                  scope.probe = lines.join('\n')
                },
              })
              scope.rhwpStudio.automation.execute('ext:e2e-open-text-read')
              return scope.probe!
            })
      const documents = (await call('open_documents', { action: 'list' })).documents
      const tab = documents.find((doc: { path: string }) => doc.path === file)
      expect(tab).toBeTruthy()
      expect((await call('open_documents', { action: 'read', target: tab.id })).content).toContain(
        'Alpha draft',
      )
      const old = await call('read_open_text', { document: tab.id })
      await typeUser()
      const draft = await uiText()
      expect(draft).toContain('user')
      const edits = [
        { op: 'replace_text', find: 'draft', text: 'edited' },
        {
          op: 'insert_paragraphs',
          anchor: 'Alpha edited',
          where: 'after',
          paragraphs: ['Inserted by MCP'],
        },
      ]
      const applyCurrent = async () => {
        // Native typing/layout can publish its final revision after the text is visible.
        // Retry only a refusal made before mutation, never a timeout or an unknown outcome.
        for (let attempt = 0; attempt < 5; attempt++) {
          const current = await call('read_open_text', { document: tab.id })
          try {
            return await call('apply_open_text_edits', {
              document: tab.id,
              revision: current.revision,
              edits,
            })
          } catch (error) {
            if (attempt === 4 || !String(error).includes('the document changed since the read'))
              throw error
          }
        }
      }
      await expect(
        call('apply_open_text_edits', { document: tab.id, revision: old.revision, edits }),
      ).rejects.toThrow('changed')
      expect(await uiText()).toBe(draft)
      let read = await call('read_open_text', { document: file })
      await expect(
        call('apply_open_text_edits', {
          document: tab.id,
          revision: read.revision,
          edits: [edits[0], { op: 'replace_text', find: 'missing target', text: 'bad' }],
        }),
      ).rejects.toThrow()
      expect(await uiText()).toBe(draft)
      await applyCurrent()
      await expect.poll(uiText).toContain('Inserted by MCP')
      expect(await uiText()).toContain('user')
      expect(await readFile(file)).toEqual(diskBefore)
      await page.screenshot({ path: testInfo.outputPath(`${format}-edited.png`) })
      if (format === 'md') {
        await expect(page.locator('.doc-editor strong')).toHaveText('bold')
        await expect(page.locator('.doc-editor td').filter({ hasText: 'kept' })).toHaveCount(1)
        await page.locator('.doc-editor').click()
        await page.keyboard.press('Control+z')
      } else
        await studio().evaluate(() =>
          (window as unknown as { rhwpStudio: Studio }).rhwpStudio.automation.execute('edit:undo'),
        )
      await expect.poll(uiText).toBe(draft)
      await applyCurrent()
      expect((await call('open_documents', { action: 'save', target: tab.id })).savedTo).toBe(file)
      await call('open_documents', { action: 'close', target: tab.id })
      await call('open_in_genoffice', { path: file })
      page = await waitForPageWithUrl(launched.app, format === 'md' ? '://markdown/' : '://hwp/')
      await ready(page)
      read = await call('read_open_text', { document: file })
      expect(read.content).toContain('Inserted by MCP')
      expect(read.content).toContain('user')
      expect(read.content).toContain('kept')
      await expect.poll(uiText).toContain('Inserted by MCP')
    } finally {
      await hardKill(launched)
      await client.close().catch(() => {})
    }
  })
}

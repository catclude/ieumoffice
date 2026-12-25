import { z } from 'zod'
import { validateOpenTextEdits, type OpenTextEdit } from '@genoffice/electron-utils/open-text-edit'
import type { McpToolDefinition } from '../mcp-server'
import type { OpenDocumentsControl } from './open-documents-tools'
import { resolveOpenDocument } from './open-documents-tools'

/** Kept off the internal agent server, whose reads have a separate withholding policy. */
export function createOpenTextTools(control?: OpenDocumentsControl): McpToolDefinition[] {
  const target = async (value: unknown) => {
    if (!control?.readText || !control.applyText)
      throw new Error('live text editing is unavailable')
    if (typeof value !== 'string' || !value.trim())
      throw new Error('document requires an exact tab id or path')
    const documents = await control.list()
    const byId = documents.find((doc) => doc.id === value.trim())
    const matches = byId
      ? [byId]
      : documents.filter((doc) => resolveOpenDocument([doc], value.trim()))
    if (matches.length > 1) throw new Error('several tabs have this path; use an exact tab id')
    const tab = matches[0]
    if (!tab) throw new Error('no matching open document; call open_documents with action list')
    if (tab.kind !== 'markdown' && tab.kind !== 'hwp')
      throw new Error('this tool requires an open Markdown or HWP/HWPX document')
    if (tab.kind === 'markdown' && tab.filePath && !/\.(md|markdown)$/i.test(tab.filePath)) {
      throw new Error('this tool requires Markdown, not a plain text or JSON tab')
    }
    return tab
  }
  const occurrence = z.number().int().positive().optional()
  return [
    {
      name: 'read_open_text',
      description:
        'Read live plain text and a revision token from an open Markdown or HWP/HWPX tab, including unsaved edits. Select document by exact tab id or path from open_documents. Use this revision for apply_open_text_edits; a later edit, Undo, reload or different tab invalidates it. Does not read a disk copy.',
      inputSchema: { document: z.string() },
      handler: async (args) => {
        const tab = await target(args.document)
        return { id: tab.id, kind: tab.kind, ...(await control!.readText!(tab)) }
      },
    },
    {
      name: 'apply_open_text_edits',
      description:
        'Edit an open Markdown or HWP/HWPX tab using the revision from read_open_text. One batch is one Undo step, all or nothing; later operations see earlier results. replace_text replaces one exact case-sensitive match within a paragraph; use occurrence (1-based) for repeated text. insert_paragraphs adds plain paragraphs before/after the paragraph containing anchor, or at end. Existing formatting and tables are preserved. No save: use open_documents action save. Stale revisions and protected edits are refused. Close the Markdown source pane first.',
      inputSchema: {
        document: z.string(),
        revision: z.string().min(1),
        edits: z
          .array(
            z.discriminatedUnion('op', [
              z
                .object({
                  op: z.literal('replace_text'),
                  find: z.string().min(1),
                  text: z.string(),
                  occurrence,
                })
                .strict(),
              z
                .object({
                  op: z.literal('insert_paragraphs'),
                  anchor: z.string().optional(),
                  where: z.enum(['before', 'after', 'end']),
                  paragraphs: z.array(z.string()).min(1).max(1000),
                  occurrence,
                })
                .strict(),
            ]),
          )
          .min(1)
          .max(100),
      },
      handler: async (args) => {
        const edits = args.edits as OpenTextEdit[]
        validateOpenTextEdits(edits)
        if (typeof args.revision !== 'string' || !args.revision)
          throw new Error('revision is required')
        const tab = await target(args.document)
        return { id: tab.id, ...(await control!.applyText!(tab, args.revision, edits)) }
      },
    },
  ]
}

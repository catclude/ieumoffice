import type { Editor } from '@tiptap/core'
import type { Node } from '@tiptap/pm/model'
import { closeHistory } from '@tiptap/pm/history'
import {
  validateOpenTextEdits,
  type OpenTextEdit,
  type OpenTextSnapshot,
} from '@genoffice/electron-utils/open-text-edit'

function findText(doc: Node, text: string, occurrence?: number) {
  if (text.includes('\ufffc')) throw new Error('text edits cannot replace an inline object')
  const hits: { from: number; to: number; block: number; node: Node }[] = []
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return
    const line = node.textBetween(0, node.content.size, '', '\ufffc')
    for (
      let start = line.indexOf(text);
      start !== -1;
      start = line.indexOf(text, start + text.length)
    ) {
      hits.push({ from: pos + 1 + start, to: pos + 1 + start + text.length, block: pos, node })
    }
    return false
  })
  if (!occurrence && hits.length !== 1) {
    throw new Error(hits.length ? 'ambiguous text; specify occurrence' : 'text not found')
  }
  const hit = hits[(occurrence ?? 1) - 1]
  if (!hit) throw new Error('text occurrence not found')
  return hit
}

/** Prepare every step without dispatching: a refused batch has no effect on history or dirtiness. */
export function applyMarkdownTextEdits(editor: Editor, edits: OpenTextEdit[]): number {
  validateOpenTextEdits(edits)
  if (!editor.isEditable || editor.view.composing)
    throw new Error('the editor is busy or read only')
  const tr = closeHistory(editor.state.tr)
  for (const edit of edits) {
    if (edit.op === 'replace_text') {
      const hit = findText(tr.doc, edit.find, edit.occurrence)
      tr.insertText(edit.text, hit.from, hit.to)
    } else {
      const hit = edit.where === 'end' ? null : findText(tr.doc, edit.anchor!, edit.occurrence)
      const pos = hit
        ? hit.block + (edit.where === 'after' ? hit.node.nodeSize : 0)
        : tr.doc.content.size
      const nodes = edit.paragraphs.map((text) =>
        editor.schema.nodes.paragraph!.create(null, text ? editor.schema.text(text) : undefined),
      )
      tr.insert(pos, nodes)
    }
  }
  tr.doc.check()
  editor.view.dispatch(tr.scrollIntoView())
  // The person's next keystroke starts another history group too.
  editor.view.dispatch(closeHistory(editor.state.tr))
  return edits.length
}

/** Tokens are scoped to this editor mount and include edits followed by Undo. */
export function createMarkdownTextSession(editor: Editor, serialize: () => string) {
  const epoch = crypto.randomUUID()
  let revision = 0
  const seen = new Map<string, { revision: number; source: string }>()
  const onTransaction = ({ transaction }: { transaction: { docChanged: boolean } }) => {
    if (transaction.docChanged) revision += 1
  }
  editor.on('transaction', onTransaction)
  return {
    read(): OpenTextSnapshot {
      const token = `${epoch}:${crypto.randomUUID()}`
      seen.set(token, { revision, source: serialize() })
      if (seen.size > 20) seen.delete(seen.keys().next().value!)
      return {
        revision: token,
        content: editor.state.doc.textBetween(0, editor.state.doc.content.size, '\n', '\ufffc'),
      }
    },
    apply(token: string, edits: OpenTextEdit[]) {
      const baseline = seen.get(token)
      if (!baseline || baseline.revision !== revision || baseline.source !== serialize()) {
        throw new Error('the document changed since the read; read_open_text again')
      }
      const applied = applyMarkdownTextEdits(editor, edits)
      seen.clear()
      return { applied }
    },
    dispose: () => editor.off('transaction', onTransaction),
  }
}

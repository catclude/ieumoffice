/** Live editor text edits. These never describe a disk write. */
export type OpenTextEdit =
  | { op: 'replace_text'; find: string; text: string; occurrence?: number }
  | {
      op: 'insert_paragraphs'
      anchor?: string
      occurrence?: number
      where: 'before' | 'after' | 'end'
      paragraphs: string[]
    }

export interface OpenTextSnapshot {
  revision: string
  content: string
}

export type OpenTextRequest =
  | { id: string; action: 'read'; expires: number }
  | { id: string; action: 'apply'; expires: number; revision: string; edits: OpenTextEdit[] }

export type OpenTextReply =
  | { id: string; ok: true; result: OpenTextSnapshot | { applied: number } }
  | { id: string; ok: false; error: string }

export const OPEN_TEXT_CHANNELS = {
  request: 'open-text:request',
  reply: 'open-text:reply',
} as const

export interface OpenTextBridge {
  onRequest(handler: (request: OpenTextRequest) => void): () => void
  reply(reply: OpenTextReply): void
}

const hasLineControl = (text: string): boolean =>
  Array.from(text).some((char) => char.charCodeAt(0) < 32 && char !== '\t')

/** Also validate at the editor boundary, before starting a transaction. */
export function validateOpenTextEdits(edits: OpenTextEdit[]): void {
  if (!Array.isArray(edits) || edits.length < 1 || edits.length > 100) {
    throw new Error('edits must contain 1 to 100 operations')
  }
  for (const edit of edits) {
    if (!edit || typeof edit !== 'object') throw new Error('invalid text edit')
    if (
      edit.occurrence !== undefined &&
      (!Number.isSafeInteger(edit.occurrence) || edit.occurrence < 1)
    )
      throw new Error('occurrence must be a positive integer')
    if (edit.op === 'replace_text') {
      if (typeof edit.find !== 'string' || !edit.find || typeof edit.text !== 'string') {
        throw new Error('replace_text requires nonempty find and text')
      }
      if (hasLineControl(edit.find + edit.text)) {
        throw new Error('replace_text accepts one line; use insert_paragraphs for new paragraphs')
      }
    } else if (edit.op === 'insert_paragraphs') {
      if (!['before', 'after', 'end'].includes(edit.where)) throw new Error('invalid where')
      if (edit.where !== 'end' && (typeof edit.anchor !== 'string' || !edit.anchor)) {
        throw new Error('before/after requires a nonempty anchor')
      }
      if (
        !Array.isArray(edit.paragraphs) ||
        edit.paragraphs.length < 1 ||
        edit.paragraphs.length > 1000 ||
        edit.paragraphs.some((line) => typeof line !== 'string' || hasLineControl(line))
      ) {
        throw new Error('paragraphs must contain 1 to 1000 lines of plain text')
      }
    } else throw new Error('unsupported text edit')
    const allowed =
      edit.op === 'replace_text'
        ? ['op', 'find', 'text', 'occurrence']
        : ['op', 'anchor', 'occurrence', 'where', 'paragraphs']
    if (Object.keys(edit).some((key) => !allowed.includes(key)))
      throw new Error('unknown edit argument')
  }
  if (JSON.stringify(edits).length > 1_000_000) throw new Error('text edit batch is too large')
}

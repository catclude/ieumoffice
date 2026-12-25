import { afterEach, describe, expect, it } from 'vitest'
import { Editor } from '@tiptap/core'
import { buildExtensions } from '../src/renderer/editor/extensions'
import { createMarkdownTextSession } from '../src/renderer/open-text-edit'
import {
  captureMarkdownSource,
  serializeMarkdown,
} from '../src/renderer/markdown/roundtripSerializer'
import { parseDocText } from '../src/renderer/markdown/docText'

const editors: Editor[] = []
afterEach(() => editors.splice(0).forEach((editor) => editor.destroy()))

function setup(
  markdown = '# Heading\n\nUser **bold** draft\n\n| A | B |\n| --- | --- |\n| kept | cell |\n',
) {
  const editor = new Editor({
    extensions: buildExtensions({
      slashController: { onOpen() {}, onUpdate() {}, onKeyDown: () => false, onClose() {} },
      slashItems: () => [],
    }),
    content: '',
  })
  editor.commands.setContent(markdown, { contentType: 'markdown' })
  editors.push(editor)
  const envelope = parseDocText(markdown)
  const original = captureMarkdownSource(markdown, envelope, editor.state.doc)
  const serialize = () =>
    serializeMarkdown(
      envelope,
      editor.state.doc,
      () => editor.markdown!.serialize(editor.getJSON()),
      original,
    )
  return { editor, session: createMarkdownTextSession(editor, serialize), serialize }
}

describe('live Markdown text edits', () => {
  it('keeps draft text, unrelated marks, table and raw source; one Undo restores the whole batch', () => {
    const { editor, session, serialize } = setup()
    const before = editor.getJSON()
    const sourceBefore = serialize()
    const read = session.read()
    expect(read.content).toContain('User bold draft')
    expect(
      session.apply(read.revision, [
        { op: 'replace_text', find: 'draft', text: 'edited' },
        {
          op: 'insert_paragraphs',
          anchor: 'User bold edited',
          where: 'after',
          paragraphs: ['New line', 'Another line'],
        },
      ]),
    ).toEqual({ applied: 2 })
    expect(serialize()).toContain('User **bold** edited')
    expect(serialize()).toContain('| kept | cell |')
    expect(editor.commands.undo()).toBe(true)
    expect(editor.getJSON()).toEqual(before)
    expect(serialize()).toBe(sourceBefore)
  })

  it('rejects stale and cross-tab revisions, including edit followed by Undo', () => {
    const { editor, session } = setup()
    const read = session.read()
    const other = setup()
    const edits = [{ op: 'replace_text' as const, find: 'draft', text: 'bad' }]
    expect(() => other.session.apply(read.revision, edits)).toThrow('changed')
    editor.commands.insertContent('user input')
    editor.commands.undo()
    const before = editor.getJSON()
    expect(() => session.apply(read.revision, edits)).toThrow('changed')
    expect(editor.getJSON()).toEqual(before)
  })

  it('never dispatches an early operation when a later target is missing or ambiguous', () => {
    const { editor, session } = setup('draft\n\nrepeat\n\nrepeat\n')
    const before = editor.state
    const read = session.read()
    expect(() =>
      session.apply(read.revision, [
        { op: 'replace_text', find: 'draft', text: 'changed' },
        { op: 'replace_text', find: 'repeat', text: 'bad' },
      ]),
    ).toThrow('ambiguous')
    expect(editor.state).toBe(before)
    expect(() =>
      session.apply(read.revision, [{ op: 'replace_text', find: 'missing', text: 'bad' }]),
    ).toThrow('not found')
    expect(editor.state).toBe(before)
    session.apply(read.revision, [
      { op: 'replace_text', find: 'repeat', text: 'second', occurrence: 2 },
    ])
    expect(editor.getText()).toContain('repeat\n\nsecond')
  })

  it('does not combine the MCP batch with later typing or accept replayed revisions', () => {
    const { editor, session } = setup('draft')
    const read = session.read()
    const edits = [{ op: 'replace_text' as const, find: 'draft', text: 'changed' }]
    session.apply(read.revision, edits)
    expect(() => session.apply(read.revision, edits)).toThrow('changed')
    editor.commands.insertContent('next')
    editor.commands.undo()
    expect(editor.getText()).toBe('changed')
    editor.commands.undo()
    expect(editor.getText()).toBe('draft')
  })
})

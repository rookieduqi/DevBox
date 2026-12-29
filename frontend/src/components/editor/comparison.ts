import { RangeSet, StateEffect, StateField, type Text } from '@codemirror/state'
import { Decoration, EditorView, GutterMarker, gutter, highlightWhitespace } from '@codemirror/view'

export type CompareSide = 'left' | 'right'
export type LineMark = Readonly<{ line: number; kind: 'added' | 'removed' | 'modified' }>

class Sign extends GutterMarker {
  constructor(readonly elementClass: string, readonly symbol: string, readonly label: string) {
    super()
  }
  toDOM() {
    const node = document.createElement('span')
    node.textContent = this.symbol
    node.title = this.label
    return node
  }
}

function style(kind: LineMark['kind'], before: boolean, label: string) {
  const classes = 'cm-diff-' + kind + (before ? ' cm-diff-before' : ' cm-diff-after')
  return {
    line: Decoration.line({ class: classes }),
    sign: new Sign(classes, before ? '−' : '+', label)
  }
}

const added = style('added', false, '新增')
const removed = style('removed', true, '删除')
const before = style('modified', true, '修改前')
const after = style('modified', false, '修改后')
const empty = { lines: Decoration.none, signs: RangeSet.empty as RangeSet<GutterMarker> }

type MarkSet = { side: CompareSide; marks?: readonly LineMark[] }
export const setMarks = StateEffect.define<MarkSet>()

function decorate(doc: Text, { side, marks }: MarkSet) {
  if (!marks?.length) return empty
  const lines = []
  const signs = []
  for (const { line, kind } of marks) {
    if (!Number.isInteger(line) || line < 1 || line > doc.lines) continue
    const pos = doc.line(line).from
    const item = kind === 'added' ? added : kind === 'removed' ? removed : side === 'left' ? before : after
    lines.push(item.line.range(pos))
    signs.push(item.sign.range(pos))
  }
  return { lines: Decoration.set(lines, true), signs: RangeSet.of(signs, true) }
}

const changes = StateField.define({
  create: () => empty,
  update(current, tr) {
    // A marker refers to the previous comparison, never map it across an edit.
    if (tr.docChanged) return empty
    for (const effect of tr.effects) if (effect.is(setMarks)) return decorate(tr.newDoc, effect.value)
    return current
  },
  provide: field => EditorView.decorations.from(field, value => value.lines)
})

const signs = gutter({
  class: 'cm-diff-gutter',
  markers: view => view.state.field(changes).signs
})

export function comparison(side: CompareSide | undefined, marks?: readonly LineMark[]) {
  if (!side) return []
  return [
    changes.init(state => decorate(state.doc, { side, marks })),
    signs, highlightWhitespace()
  ]
}

import {shallowRef} from "vue"

import {REGEXP_METACHARACTER_REGEX, THROUGH_LAST_TEXTBLOCK_BREAK_REGEX, TRAILING_SLASH_COMMAND_REGEX} from "@/constants/regex"
import {Extension} from "@tiptap/core"
import {Fragment, Slice} from "@tiptap/pm/model"
import {PluginKey} from "@tiptap/pm/state"
import {canSplit, liftTarget, ReplaceAroundStep} from "@tiptap/pm/transform"
import Suggestion from "@tiptap/suggestion"

import type {IconName} from "@/types/icons"
import type {SlashMenu} from "@/ui/common/(misc)/SlashCommandRows"
import type {ChainedCommands, Editor, Range} from "@tiptap/core"
import type {NodeRange, NodeType} from "@tiptap/pm/model"
import type {Transaction} from "@tiptap/pm/state"
import type {SuggestionProps} from "@tiptap/suggestion"
import type {Ref} from "vue"
import type {NestedCommand} from "../types"

type SlashGroup = "task" | "text" | "list" | "insert"
type SlashItem = {row: SlashMenu["rows"][number]; group?: SlashGroup; apply: (editor: Editor, range: Range) => void}

export function useSlashMenu(commands: readonly NestedCommand[], linkDialogOpen: Ref<boolean>) {
  let suggestion: SuggestionProps<SlashItem, SlashItem> | null = null

  const menu = shallowRef<SlashMenu | null>(null)

  const slashKey = new PluginKey("dailySlashMenu")
  const commandLabels = commands.map(({label}) => label.replace(REGEXP_METACHARACTER_REGEX, "\\$&")).join("|")
  const nested = commandLabels ? new RegExp(`(?:^|[\\s([{])(/(?:${commandLabels})\\s+[^\\n]*)$`, "i") : null
  const nestedQuery = commandLabels ? new RegExp(`^(${commandLabels})\\s+(.*)$`, "i") : null

  const extension = Extension.create({
    name: "dailySlashMenu",
    priority: 110,
    addProseMirrorPlugins() {
      return [
        Suggestion<SlashItem, SlashItem>({
          editor: this.editor,
          pluginKey: slashKey,
          char: "/",
          allow: ({editor, state}) => {
            const {$from} = state.selection
            const marks = state.storedMarks ?? $from.marks()
            return editor.isEditable && !$from.parent.type.spec.code && !marks.some(({type}) => type.name === "code")
          },
          findSuggestionMatch: ({$position}) => {
            if (!$position.parent.isTextblock) return null

            const before = $position.parent.textBetween(0, $position.parentOffset, "\n", "\ufffc").replace(THROUGH_LAST_TEXTBLOCK_BREAK_REGEX, "")
            const text = nested?.exec(before)?.[1] ?? before.match(TRAILING_SLASH_COMMAND_REGEX)?.[1]
            if (!text) return null

            const to = $position.pos
            return {range: {from: to - text.length, to}, query: text.slice(1), text}
          },
          items: ({query}) => getItems(query),
          command: ({editor, range, props}) => props.apply(editor, range),
          render: () => ({
            onStart: (next) => update(next),
            onUpdate: (next) => update(next),
            onExit: () => clear(),
            onKeyDown: ({event}) => handleKeyDown(event),
          }),
        }),
      ]
    },
  })

  function pick(index: number) {
    if (!suggestion || !Number.isInteger(index)) return false
    const item = suggestion.items[index]
    if (!item) return false
    suggestion.command(item)
    return true
  }

  function dismiss(editor: Editor) {
    if (suggestion && !editor.isDestroyed) editor.view.dispatch(editor.state.tr.setMeta(slashKey, {exit: true}))
    clear()
  }

  function getItems(query: string): SlashItem[] {
    const match = nestedQuery?.exec(query)
    if (match) {
      const command = commands.find(({label}) => label.toLowerCase() === match[1].toLowerCase())
      if (!command || command.isAvailable?.() === false) return []

      return command.getItems(match[2].trim()).map(({apply, ...row}) => ({
        row: {...row, tone: command.tone},
        apply(editor, range) {
          editor.chain().focus().deleteRange(range).run()
          apply()
        },
      }))
    }

    type BlockCommand = [group: SlashGroup, label: string, icon: IconName, command: (chain: ChainedCommands) => ChainedCommands]
    const headingLevels = [1, 2, 3, 4, 5, 6] as const
    const blockCommands: BlockCommand[] = [
      ["text", "Paragraph", "markdown", (chain) => formatParagraph(chain, false)],
      ...headingLevels.map((level): BlockCommand => ["text", `Heading ${level}`, `heading-${level}`, (chain) => chain.toggleHeading({level})]),
      ["text", "Quote", "quote", (chain) => chain.toggleBlockquote()],
      ["text", "Code Block", "code-block", (chain) => chain.toggleCodeBlock()],
      ["text", "Clear Formatting", "remove-formatting", (chain) => formatParagraph(chain, true)],
      ["list", "Bullet List", "layout-list", (chain) => chain.toggleBulletList()],
      ["list", "Numbered List", "list-ordered", (chain) => chain.toggleOrderedList()],
      ["list", "Checkbox", "checkbox", (chain) => chain.toggleTaskList()],
      ["insert", "Divider", "minus", (chain) => chain.setHorizontalRule()],
      ["insert", "Table", "table", (chain) => chain.insertTable({rows: 3, cols: 3, withHeaderRow: true})],
    ]
    const blocks: SlashItem[] = blockCommands.map(([group, label, icon, command]) => ({
      group,
      row: {label, icon},
      apply: (editor, range) => command(editor.chain().focus().deleteRange(range)).run(),
    }))
    const taskItems: SlashItem[] = commands
      .filter((command) => command.isAvailable?.() !== false)
      .map(({label, icon}) => ({
        group: "task",
        row: {label, icon},
        apply: (editor, range) => editor.chain().focus().insertContentAt(range, `/${label} `).run(),
      }))
    const link: SlashItem = {
      group: "insert",
      row: {label: "Link", icon: "link"},
      apply(editor, range) {
        editor.commands.deleteRange(range)
        linkDialogOpen.value = true
      },
    }
    return [...taskItems, ...blocks, link].filter(({row}) => row.label.toLowerCase().includes(query.toLowerCase()))
  }

  function update(next: SuggestionProps<SlashItem, SlashItem>) {
    const selected = suggestion?.query === next.query ? (menu.value?.selected ?? 0) : 0
    suggestion = next
    const rows = next.items.map(({row, group}, index, items) =>
      index > 0 && group !== items[index - 1].group ? {...row, separatorBefore: true} : row,
    )
    menu.value = rows.length ? {rows, selected: Math.min(selected, rows.length - 1)} : null
  }

  function getAnchor() {
    if (!suggestion || suggestion.editor.isDestroyed) return new DOMRect()

    try {
      const {left, right, top, bottom} = suggestion.editor.view.coordsAtPos(suggestion.range.to)
      return new DOMRect(left, top, right - left, bottom - top)
    } catch {
      return suggestion.clientRect?.() ?? new DOMRect()
    }
  }

  function handleKeyDown(event: KeyboardEvent) {
    const current = menu.value
    if (!current) return false

    if (event.key === "Enter" && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) return pick(current.selected)
    const ctrl = event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey
    const key = event.key.toLowerCase()
    const next = key === "arrowdown" || (ctrl && (key === "n" || key === "j"))
    const previous = key === "arrowup" || (ctrl && (key === "p" || key === "k"))
    if (!next && !previous) return false

    const count = current.rows.length
    menu.value = {...current, selected: (current.selected + (next ? 1 : count - 1)) % count}
    return true
  }

  function clear() {
    suggestion = null
    menu.value = null
  }

  return {extension, menu, getAnchor, pick, dismiss}
}

function formatParagraph(chain: ChainedCommands, clearMarks: boolean) {
  return chain.command(({tr, state}) => {
    const {paragraph, blockquote, listItem, taskItem, orderedList} = state.schema.nodes
    const pos = tr.selection.from
    tr.setBlockType(pos, pos, paragraph)

    while (true) {
      const range = tr.selection.$from.blockRange()
      if (!range) break
      if (range.parent.type === listItem || range.parent.type === taskItem) {
        if (range.startIndex === 0) liftListParagraph(tr, range, orderedList)
        break
      }
      if (range.parent.type !== blockquote) break
      const target = liftTarget(range)
      if (target === null) break
      tr.lift(range, target)
    }

    const {$from} = tr.selection
    if (clearMarks) tr.removeMark($from.start(), $from.end()).setStoredMarks([])
    tr.setMeta("preventAutolink", true)
    return true
  })
}

function liftListParagraph(tr: Transaction, range: NodeRange, orderedList: NodeType) {
  const hasContinuation = range.parent.childCount > 1
  if (hasContinuation) {
    // The remaining item needs a paragraph as its first block.
    if (!canSplit(tr.doc, range.end)) return
    tr.split(range.end)
  }

  const {$from} = tr.selection
  const {depth} = range
  const listDepth = depth - 1
  const list = $from.node(listDepth)
  const index = $from.index(listDepth)
  const atStart = index === 0
  const atEnd = index === list.childCount - 1
  const start = $from.before(depth)
  const end = $from.after(depth)
  const before = atStart ? Fragment.empty : Fragment.from(list.copy(Fragment.empty))
  const attrs = list.type === orderedList ? {...list.attrs, start: list.attrs.start + index + Number(!hasContinuation)} : list.attrs
  const after = atEnd ? Fragment.empty : Fragment.from(list.type.create(attrs))
  const slice = new Slice(before.append(after), atStart ? 0 : 1, atEnd ? 0 : 1)

  tr.step(new ReplaceAroundStep(start - Number(atStart), end + Number(atEnd), start + 1, end - 1, slice, Number(!atStart), true))
}

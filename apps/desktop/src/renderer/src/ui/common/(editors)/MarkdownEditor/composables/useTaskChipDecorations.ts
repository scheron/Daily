import {computed, toValue, watch} from "vue"

import {STANDALONE_ASSISTANT_TASK_ID_REGEX} from "@shared/constants/regex"
import {useTasksStore} from "@/stores/tasks"
import {createTaskChipElement} from "@/utils/tasks/createTaskChipElement"
import {resolveTaskChip} from "@/utils/tasks/resolveTaskChip"
import {Extension} from "@tiptap/core"
import {Plugin, PluginKey} from "@tiptap/pm/state"
import {Decoration, DecorationSet} from "@tiptap/pm/view"

import type {TaskChipData} from "@/types/tasks"
import type {Editor} from "@tiptap/core"
import type {EditorState} from "@tiptap/pm/state"
import type {MaybeRefOrGetter} from "vue"

/** Renders live standalone `DT-…` task IDs as lossless inline chip decorations that reveal raw text on selection. */
export function useTaskChipDecorations(editor: MaybeRefOrGetter<Editor | null>, enabled: MaybeRefOrGetter<boolean>) {
  type TaskChipsPluginState = {
    decorations: DecorationSet
    focused: boolean
  }

  const tasksStore = useTasksStore()
  const pluginKey = new PluginKey<TaskChipsPluginState>("dailyTaskChips")

  const taskChipSignature = computed(() => {
    if (!toValue(enabled)) return ""
    return tasksStore.tasks.map((task) => `${task.id}:${task.status}:${task.deletedAt ?? ""}`).join("|")
  })

  const extension = Extension.create({
    name: "dailyTaskChips",
    addProseMirrorPlugins() {
      return [
        new Plugin<TaskChipsPluginState>({
          key: pluginKey,
          state: {
            init(_, state) {
              return {focused: false, decorations: buildDecorations(state, false)}
            },
            apply(tr, value, _, newState) {
              const meta = tr.getMeta(pluginKey) as "refresh" | boolean | undefined
              const focused = typeof meta === "boolean" ? meta : value.focused
              const refresh = meta !== undefined
              if (!tr.docChanged && !tr.selectionSet && !refresh) return value
              return {focused, decorations: buildDecorations(newState, focused)}
            },
          },
          props: {
            decorations(state) {
              return pluginKey.getState(state)?.decorations ?? DecorationSet.empty
            },
            handleDOMEvents: {
              focus(view) {
                if (pluginKey.getState(view.state)?.focused) return false
                view.dispatch(view.state.tr.setMeta(pluginKey, true).setMeta("addToHistory", false))
                return false
              },
              blur(view) {
                if (!pluginKey.getState(view.state)?.focused) return false
                view.dispatch(view.state.tr.setMeta(pluginKey, false).setMeta("addToHistory", false))
                return false
              },
            },
          },
        }),
      ]
    },
  })

  function buildDecorations(state: EditorState, focused: boolean) {
    if (!toValue(enabled)) return DecorationSet.empty

    const {doc, selection} = state
    const decorations: Decoration[] = []

    doc.descendants((node, pos) => {
      if (node.type.spec.code) return false
      if (!node.isTextblock) return true

      const blockText = node.textBetween(0, node.content.size, "\n", "\ufffc")
      for (const match of blockText.matchAll(STANDALONE_ASSISTANT_TASK_ID_REGEX)) {
        const taskId = match[0]
        const from = pos + 1 + match.index
        const to = from + taskId.length

        if (isSelectionIntersecting(selection.from, selection.to, selection.empty, from, to, focused)) continue
        if (hasExcludedMark(doc, from, to)) continue

        const chip = resolveTaskChip(taskId, tasksStore.findTaskById)
        if (!chip) continue

        decorations.push(
          Decoration.widget(from, () => createChipWidget(chip), {
            side: -1,
            key: `task-chip:${chip.id}:${chip.status}`,
            ignoreSelection: true,
            stopEvent: (event) =>
              event.type === "mousedown" ||
              event.type === "pointerdown" ||
              event.type === "click" ||
              event.type === "keydown" ||
              event.type === "keypress",
          }),
          Decoration.inline(from, to, {class: "daily-task-chip-source"}),
        )
      }

      return false
    })

    return decorations.length ? DecorationSet.create(doc, decorations) : DecorationSet.empty
  }

  watch([() => toValue(enabled), taskChipSignature], () => {
    const current = toValue(editor)
    if (!current || current.isDestroyed) return
    current.view.dispatch(current.state.tr.setMeta(pluginKey, "refresh").setMeta("addToHistory", false))
  })

  return {extension}
}

function isSelectionIntersecting(selFrom: number, selTo: number, empty: boolean, from: number, to: number, focused: boolean) {
  if (!empty) return selFrom < to && selTo > from
  return focused ? selFrom >= from && selFrom <= to : selFrom > from && selFrom < to
}

function hasExcludedMark(doc: EditorState["doc"], from: number, to: number) {
  let excluded = false
  doc.nodesBetween(from, to, (node) => {
    if (node.isText && node.marks.some((mark) => mark.type.name === "code" || mark.type.name === "link")) {
      excluded = true
      return false
    }
    return true
  })
  return excluded
}

function createChipWidget(chip: TaskChipData) {
  const element = createTaskChipElement(chip, {interactive: true})
  element.contentEditable = "false"
  // Prevent ProseMirror from moving the caret into the hidden ID text before click fires.
  element.addEventListener("mousedown", (event) => {
    if (event instanceof MouseEvent && event.button === 0) event.preventDefault()
  })
  return element
}

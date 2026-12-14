import {computed, shallowRef, watch} from "vue"
import {Lexer} from "marked"
import {storeToRefs} from "pinia"

import {MARKDOWN_BLOCKQUOTE_PREFIX_REGEX, MARKDOWN_CHECKBOX_PREFIX_REGEX, MARKDOWN_LIST_MARKER_REGEX} from "@/constants/regex"
import {useTaskEditorStore} from "@/stores/task-editor"
import {nestedTarget} from "@/ui/modules/RightPanel/nestedTarget"

import type {Token} from "marked"

export function useSubtaskDraftTitle() {
  const {subtaskDraft} = storeToRefs(useTaskEditorStore())
  const rowEdit = shallowRef<{draft: NonNullable<typeof subtaskDraft.value>; content: string; prefix: string}>()

  watch(
    nestedTarget,
    (target) => {
      if (target?.kind === "subtask-draft") rowEdit.value = undefined
    },
    {flush: "sync"},
  )

  const draftLine = computed(() => {
    const draft = subtaskDraft.value
    const content = draft?.content ?? ""
    const firstLine = content.split("\n", 1)[0]
    const edit = rowEdit.value
    // Keep newly typed markers visible so the next input event edits the same text.
    const prefix = edit && edit.draft === draft && edit.content === content ? edit.prefix : containerPrefix(firstLine)
    const attachments: string[] = []
    let start = prefix.length
    let title = ""
    if (firstLine.includes("![")) {
      const source = content.split("\n\n", 1)[0]
      for (const image of imageSpans(Lexer.lexInline(source), source)) {
        if (image.start >= firstLine.length) break
        title += content.slice(start, image.start)
        attachments.push(image.raw)
        start = image.start + image.raw.length
      }
    }
    title += firstLine.slice(start)
    return {
      title: attachments.length ? title.trim() : title,
      prefix,
      attachments,
      end: Math.max(firstLine.length, start),
    }
  })

  return computed({
    get: () => draftLine.value.title,
    set: (line) => {
      const draft = subtaskDraft.value
      if (!draft || draft.saving) return
      const {title, prefix, attachments, end} = draftLine.value
      const attachmentOnly = attachments.length > 0 && !title
      if (attachmentOnly && !line) return

      const retainedPrefix = attachmentOnly ? "" : prefix
      const body = attachmentOnly ? `${line}\n\n${draft.content}` : [line, ...attachments].filter(Boolean).join(" ") + draft.content.slice(end)
      const hasContent = line.trim() || body.split("\n").some((part) => part.slice(containerPrefix(part).length).trim())
      const content = hasContent ? retainedPrefix + body : ""
      rowEdit.value = {draft, content, prefix: retainedPrefix}
      draft.content = content
    },
  })
}

function containerPrefix(line: string): string {
  let end = 0
  for (;;) {
    const rest = line.slice(end)
    const quote = rest.match(MARKDOWN_BLOCKQUOTE_PREFIX_REGEX)?.[0]
    if (quote) {
      end += quote.length
      continue
    }

    const list = rest.match(MARKDOWN_LIST_MARKER_REGEX)?.[0]
    if (!list || (list !== rest && list === list.trimEnd())) return line.slice(0, end)
    end += list.length

    if ("-+*".includes(list.trim())) {
      const checkbox = rest.slice(list.length).match(MARKDOWN_CHECKBOX_PREFIX_REGEX)?.[0]
      if (checkbox && checkbox !== checkbox.trimEnd()) return line.slice(0, end + checkbox.length)
    }
  }
}

function* imageSpans(tokens: Token[], source: string, offset = 0): Generator<{start: number; raw: string}> {
  let cursor = 0
  for (const token of tokens) {
    const start = source.indexOf(token.raw, cursor)
    if (start === -1) continue
    cursor = start + token.raw.length
    if (token.type === "image") yield {start: offset + start, raw: token.raw}
    else if ("tokens" in token && token.tokens) yield* imageSpans(token.tokens, token.raw, offset + start)
  }
}

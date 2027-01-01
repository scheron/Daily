import hljs from "highlight.js"
import MarkdownIt from "markdown-it"

import {ASSISTANT_TASK_URL_PREFIX} from "@shared/constants/assistant"
import {STANDALONE_ASSISTANT_TASK_ID_REGEX} from "@shared/constants/regex"
import {isAssistantTaskId} from "@shared/utils/tasks/isAssistantTaskId"
import {createTaskChipElement} from "@/utils/tasks/createTaskChipElement"

import type {TaskChipData, TaskChipResolver} from "@/types/tasks"
import type MarkdownToken from "markdown-it/lib/token.mjs"

type RenderChatMarkdownOptions = {
  taskLinks?: boolean
  resolveTaskChip?: TaskChipResolver
}

const md: MarkdownIt = new MarkdownIt({
  html: false,
  linkify: true,
  breaks: true,
  highlight: (str: string, lang: string): string => {
    if (lang && hljs.getLanguage(lang)) {
      try {
        return `<pre class="hljs"><code>${hljs.highlight(str, {language: lang, ignoreIllegals: true}).value}</code></pre>`
      } catch {}
    }
    return `<pre class="hljs"><code>${md.utils.escapeHtml(str)}</code></pre>`
  },
})

md.renderer.rules.task_chip = renderTaskChipRule

md.core.ruler.after("text_join", "assistant_task_links", (state) => {
  const {taskLinks, resolveTaskChip} = state.env as {taskLinks: boolean; resolveTaskChip?: TaskChipResolver}
  for (const token of state.tokens) {
    if (token.children) token.children = transformTaskReferences(token.children, state.Token, taskLinks, resolveTaskChip)
  }
})

export function renderChatMarkdown(text: string, options: RenderChatMarkdownOptions = {}): string {
  return md.render(text, {
    taskLinks: options.taskLinks ?? false,
    ...(options.resolveTaskChip ? {resolveTaskChip: options.resolveTaskChip} : {}),
  })
}

function renderTaskChipRule(tokens: MarkdownToken[], idx: number): string {
  return createTaskChipElement(tokens[idx].meta as TaskChipData).outerHTML
}

function transformTaskReferences(
  tokens: MarkdownToken[],
  Token: typeof MarkdownToken,
  taskLinks: boolean,
  resolveTaskChip?: TaskChipResolver,
) {
  // Formatting markers do not break a visible word.
  const chunks = tokens.map((token) => (token.type === "text" ? token.content : token.nesting ? "" : " "))
  const matches = taskLinks && resolveTaskChip ? chunks.join("").matchAll(STANDALONE_ASSISTANT_TASK_ID_REGEX) : null
  let match = matches ? (matches.next().value ?? null) : null
  let offset = 0
  let activeMatchEnd: number | null = null
  let inLink = false
  let hideLink = false

  return tokens.flatMap((token, index) => {
    const start = offset
    offset += chunks[index].length

    if (token.type === "link_open") {
      const href = token.attrGet("href") ?? ""
      inLink = true
      const isDailyScheme = href.toLowerCase().startsWith("daily:")
      const isValidTaskLink =
        taskLinks && href.startsWith(ASSISTANT_TASK_URL_PREFIX) && isAssistantTaskId(href.slice(ASSISTANT_TASK_URL_PREFIX.length))
      hideLink = isDailyScheme && !isValidTaskLink
      token.hidden = hideLink
      if (isValidTaskLink && token.attrs) {
        token.attrs = token.attrs.filter(([name]) => name !== "title")
      }
    } else if (token.type === "link_close") {
      token.hidden = hideLink
      inLink = false
    }

    if (token.type !== "text") return [token]
    if (activeMatchEnd === null && (!match || match.index >= offset)) return [token]

    const out: MarkdownToken[] = []
    let cursor = 0
    let modified = false

    if (activeMatchEnd !== null) {
      modified = true
      cursor = Math.min(activeMatchEnd - start, token.content.length)
      if (activeMatchEnd <= offset) activeMatchEnd = null
    }

    while (match && match.index < offset) {
      const id = match[0]
      const from = match.index - start
      const to = from + id.length
      const matchEnd = match.index + id.length
      match = matches!.next().value ?? null

      if (inLink || from < cursor || overlapsLink(index, matchEnd)) continue

      const chip = resolveTaskChip!(id)
      if (!chip) continue

      modified = true
      if (cursor < from) out.push(textToken(token.content.slice(cursor, from)))
      out.push(chipToken(chip))

      if (to <= token.content.length) {
        cursor = to
      } else {
        cursor = token.content.length
        activeMatchEnd = matchEnd
        break
      }
    }

    if (!modified) return [token]
    if (cursor < token.content.length) out.push(textToken(token.content.slice(cursor)))
    return out
  })

  function overlapsLink(index: number, end: number) {
    let position = offset
    for (let next = index + 1; position < end && next < tokens.length; next++) {
      if (tokens[next].tag === "a") return true
      position += chunks[next].length
    }
    return false
  }

  function chipToken(chip: TaskChipData) {
    const token = new Token("task_chip", "", 0)
    token.meta = chip
    return token
  }

  function textToken(content: string) {
    const token = new Token("text", "", 0)
    token.content = content
    return token
  }
}

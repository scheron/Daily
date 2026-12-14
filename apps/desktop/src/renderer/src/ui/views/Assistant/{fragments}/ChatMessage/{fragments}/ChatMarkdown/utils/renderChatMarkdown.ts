import hljs from "highlight.js"
import MarkdownIt from "markdown-it"

import {ASSISTANT_TASK_URL_PREFIX} from "@shared/constants/assistant"
import {STANDALONE_ASSISTANT_TASK_ID_REGEX} from "@shared/constants/regex"
import {isAssistantTaskId} from "@shared/utils/tasks/isAssistantTaskId"

import type MarkdownToken from "markdown-it/lib/token.mjs"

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

md.core.ruler.after("text_join", "assistant_task_links", (state) => {
  const {taskLinks} = state.env
  for (const token of state.tokens) {
    if (token.children) token.children = linkTaskIds(token.children, state.Token, taskLinks)
  }
})

export function renderChatMarkdown(text: string, taskLinks = false): string {
  return md.render(text, {taskLinks})
}

function linkTaskIds(tokens: MarkdownToken[], Token: typeof MarkdownToken, taskLinks: boolean) {
  // Formatting markers do not break a visible word.
  const chunks = tokens.map((token) => (token.type === "text" ? token.content : token.nesting ? "" : " "))
  const matches = chunks.join("").matchAll(STANDALONE_ASSISTANT_TASK_ID_REGEX)
  let match = taskLinks ? matches.next().value : undefined
  let offset = 0
  let linkDepth: number | null = null
  let inLink = false
  let hideLink = false
  const marks: MarkdownToken[] = []

  return tokens.flatMap((token, index) => {
    const start = offset
    offset += chunks[index].length

    if (token.type === "link_open") {
      const href = token.attrGet("href") ?? ""
      inLink = true
      hideLink =
        href.toLowerCase().startsWith("daily:") &&
        !(taskLinks && href.startsWith(ASSISTANT_TASK_URL_PREFIX) && isAssistantTaskId(href.slice(ASSISTANT_TASK_URL_PREFIX.length)))
      token.hidden = hideLink
    } else if (token.type === "link_close") {
      token.hidden = hideLink
      inLink = false
    } else if (token.nesting === 1) marks.push(token)
    else if (token.nesting === -1) marks.pop()

    if (token.type !== "text" || !match || match.index >= offset) return [token]

    const linked: MarkdownToken[] = []
    let cursor = 0
    while (match && match.index < offset) {
      const id = match[0]
      const from = match.index - start
      const to = from + id.length
      if (!inLink && from >= 0) {
        linkDepth = sharedMarkDepth(index, match.index + id.length)
      }

      if (linkDepth !== null && from >= 0) {
        if (cursor < from) linked.push(textToken(token.content.slice(cursor, from)))
        const open = new Token("link_open", "a", 1)
        open.attrSet("href", ASSISTANT_TASK_URL_PREFIX + id)
        insertLinkBoundary(linked, open, linkDepth)
        cursor = from
      }

      if (linkDepth !== null) {
        linked.push(textToken(token.content.slice(cursor, to)))
        cursor = to
        if (to <= token.content.length) {
          insertLinkBoundary(linked, new Token("link_close", "a", -1), linkDepth)
          linkDepth = null
        }
      }

      if (to > token.content.length) break
      match = matches.next().value
    }
    if (!linked.length) return [token]
    if (cursor < token.content.length) linked.push(textToken(token.content.slice(cursor)))
    return linked
  })

  function sharedMarkDepth(index: number, end: number) {
    let depth = marks.length
    let shared = depth
    let position = offset
    for (let next = index + 1; position < end; next++) {
      const token = tokens[next]
      if (token.tag === "a") return null
      depth += token.nesting
      shared = Math.min(shared, depth)
      position += chunks[next].length
    }
    return shared
  }

  function insertLinkBoundary(tokens: MarkdownToken[], boundary: MarkdownToken, depth: number) {
    const split = marks.slice(depth)
    for (const mark of split.toReversed()) tokens.push(new Token(mark.type.replace("_open", "_close"), mark.tag, -1))
    tokens.push(boundary, ...split)
  }

  function textToken(content: string) {
    const token = new Token("text", "", 0)
    token.content = content
    return token
  }
}

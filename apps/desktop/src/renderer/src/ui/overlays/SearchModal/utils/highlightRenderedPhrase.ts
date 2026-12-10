import {REGEXP_METACHARACTER_REGEX} from "@/constants/regex"
import {appendHighlightedText} from "@/utils/markdown/appendHighlightedText"

import type {MarkdownOffsetRange} from "@/utils/markdown/appendHighlightedText"

export function highlightRenderedPhrase(root: HTMLElement, phrase: string) {
  const skipped = "button, .markdown-code-block, .markdown-raw-code-block, .markdown-divider, .markdown-image"
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, (node) =>
    node.parentElement?.closest(skipped) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  )
  const pattern = new RegExp(phrase.replace(REGEXP_METACHARACTER_REGEX, "\\$&").replaceAll(" ", "\\s+"), "gu")
  const parts: {node: Text; start: number}[] = []
  let text = ""
  let cell: Element | null = null
  for (let current = walker.nextNode(); current; current = walker.nextNode()) {
    if (current instanceof Element) {
      if (current.matches(skipped) || current.matches("table")) flushSpan()
      else if (current.matches(".markdown-line, br")) text += " "
    } else if (current instanceof Text) {
      const nextCell = current.parentElement?.closest("th, td") ?? null
      if (nextCell !== cell) {
        flushSpan()
        cell = nextCell
      }
      if (!current.parentElement?.closest(".markdown-search-highlight")) parts.push({node: current, start: text.length})
      text += current.data
    }
  }
  flushSpan()

  function flushSpan() {
    highlightSpan(text, parts, pattern)
    parts.length = 0
    text = ""
  }
}

function highlightSpan(text: string, parts: readonly {node: Text; start: number}[], pattern: RegExp) {
  if (!parts.length) return
  const lowercaseText = text.toLowerCase()
  const offsets: MarkdownOffsetRange[] = []
  // A lowercase character can span more UTF-16 units than the original (İ → i + combining dot).
  if (lowercaseText.length !== text.length) {
    let start = 0
    for (const char of text) {
      const end = start + char.length
      const range: MarkdownOffsetRange = [start, end]
      for (let index = 0; index < char.toLowerCase().length; index++) offsets.push(range)
      start = end
    }
  }
  const hits: MarkdownOffsetRange[] = []
  for (const match of lowercaseText.matchAll(pattern)) {
    const start = match.index
    const end = start + match[0].length
    const from = offsets[start]?.[0] ?? start
    const to = offsets[end - 1]?.[1] ?? end
    const previous = hits.at(-1)
    if (previous && from < previous[1]) previous[1] = Math.max(previous[1], to)
    else hits.push([from, to])
  }

  let firstHit = 0
  for (const {node, start} of parts) {
    const end = start + node.length
    while (firstHit < hits.length && hits[firstHit][1] <= start) firstHit++
    const ranges: MarkdownOffsetRange[] = []
    for (let index = firstHit; index < hits.length && hits[index][0] < end; index++) {
      const [from, to] = hits[index]
      ranges.push([Math.max(start, from) - start, Math.min(end, to) - start])
    }
    if (!ranges.length) continue

    const highlighted = document.createElement("span")
    appendHighlightedText(highlighted, node.data, ranges)
    node.replaceWith(...Array.from(highlighted.childNodes))
  }
}

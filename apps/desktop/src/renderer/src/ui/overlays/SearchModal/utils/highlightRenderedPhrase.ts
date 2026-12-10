import {REGEXP_METACHARACTER_REGEX} from "@/constants/regex"
import {appendHighlightedText} from "@/utils/markdown/appendHighlightedText"

import type {MarkdownOffsetRange} from "@/utils/markdown/appendHighlightedText"

export function highlightRenderedPhrase(root: HTMLElement, phrase: string) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  const parts: {node: Text; start: number}[] = []
  let text = ""
  for (let current = walker.nextNode(); current; current = walker.nextNode()) {
    if (current instanceof Element) {
      if (current.matches(".markdown-line, th, td, br, .markdown-code-block, .markdown-raw-code-block")) text += " "
    } else if (current instanceof Text && !current.parentElement?.closest("button, .markdown-code-block, .markdown-raw-code-block")) {
      if (!current.parentElement?.closest(".markdown-search-highlight")) parts.push({node: current, start: text.length})
      text += current.data
    }
  }

  const pattern = new RegExp(phrase.replace(REGEXP_METACHARACTER_REGEX, "\\$&").replaceAll(" ", "\\s+"), "gu")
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
  const hits = Array.from(lowercaseText.matchAll(pattern), (match) => {
    const start = match.index
    const end = start + match[0].length
    return [offsets[start]?.[0] ?? start, offsets[end - 1]?.[1] ?? end]
  })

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

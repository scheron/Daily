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
      parts.push({node: current, start: text.length})
      text += current.data
    }
  }

  const pattern = new RegExp(phrase.replace(REGEXP_METACHARACTER_REGEX, "\\$&").replaceAll(" ", "\\s+"), "giu")
  const hits = Array.from(text.matchAll(pattern), (match) => [match.index, match.index + match[0].length])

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

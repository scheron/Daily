import {STANDALONE_ASSISTANT_TASK_ID_REGEX} from "@shared/constants/regex"
import {MARKDOWN_FENCE_CLOSE_REGEX, MARKDOWN_FENCE_OPEN_REGEX} from "@/constants/regex"

import type {TaskChipData, TaskChipResolver} from "@/types/tasks"

type UserMessageSegment = {kind: "text"; text: string} | {kind: "chip"; chip: TaskChipData}

/** Splits user chat text into plain text and live task chips, leaving inline code and fenced code blocks untouched. */
export function tokenizeUserMessage(text: string, resolveChip: TaskChipResolver): UserMessageSegment[] {
  if (!text) return []

  const segments: UserMessageSegment[] = []
  let plainBuffer = ""
  let index = 0
  let inFence: {char: string; length: number} | null = null

  function flushPlain() {
    if (!plainBuffer) return
    appendTextWithChips(plainBuffer, resolveChip, segments)
    plainBuffer = ""
  }

  while (index < text.length) {
    const lineEnd = text.indexOf("\n", index)
    const nextIndex = lineEnd === -1 ? text.length : lineEnd + 1
    const line = text.slice(index, nextIndex)
    const lineContent = lineEnd === -1 ? line : line.slice(0, -1)

    if (inFence) {
      appendTextSegment(segments, line)
      const closeMatch = lineContent.trimEnd().match(MARKDOWN_FENCE_CLOSE_REGEX)
      if (closeMatch && closeMatch[1][0] === inFence.char && closeMatch[1].length >= inFence.length) {
        inFence = null
      }
      index = nextIndex
      continue
    }

    const openMatch = lineContent.match(MARKDOWN_FENCE_OPEN_REGEX)
    if (openMatch) {
      const fence = openMatch[1]
      const rest = lineContent.slice(openMatch[0].length)
      if (fence[0] !== "`" || !rest.includes("`")) {
        flushPlain()
        inFence = {char: fence[0], length: fence.length}
        appendTextSegment(segments, line)
        index = nextIndex
        continue
      }
    }

    plainBuffer += line
    index = nextIndex
  }

  flushPlain()
  return segments
}

function appendTextWithChips(chunk: string, resolveChip: TaskChipResolver, segments: UserMessageSegment[]) {
  let plainStart = 0
  let index = 0

  while (index < chunk.length) {
    if (chunk[index] !== "`") {
      index++
      continue
    }

    const tickStart = index
    while (index < chunk.length && chunk[index] === "`") index++
    const tickLength = index - tickStart

    const closeEnd = findClosingBackticks(chunk, index, tickLength)
    if (closeEnd === null) continue

    if (plainStart < tickStart) appendPlainWithChips(chunk.slice(plainStart, tickStart), resolveChip, segments)
    appendTextSegment(segments, chunk.slice(tickStart, closeEnd))
    plainStart = closeEnd
    index = closeEnd
  }

  if (plainStart < chunk.length) appendPlainWithChips(chunk.slice(plainStart), resolveChip, segments)
}

function findClosingBackticks(text: string, from: number, tickLength: number): number | null {
  let index = from
  while (index < text.length) {
    if (text[index] !== "`") {
      index++
      continue
    }
    const start = index
    while (index < text.length && text[index] === "`") index++
    if (index - start === tickLength) return index
  }
  return null
}

function appendPlainWithChips(text: string, resolveChip: TaskChipResolver, segments: UserMessageSegment[]) {
  let cursor = 0
  for (const match of text.matchAll(STANDALONE_ASSISTANT_TASK_ID_REGEX)) {
    const id = match[0]
    const chip = resolveChip(id)
    if (!chip) continue

    const start = match.index
    if (cursor < start) appendTextSegment(segments, text.slice(cursor, start))
    segments.push({kind: "chip", chip})
    cursor = start + id.length
  }

  if (cursor < text.length) appendTextSegment(segments, text.slice(cursor))
}

function appendTextSegment(segments: UserMessageSegment[], text: string) {
  if (!text) return
  const last = segments.at(-1)
  if (last?.kind === "text") last.text += text
  else segments.push({kind: "text", text})
}

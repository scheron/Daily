import {describe, expect, it} from "vitest"

import {tokenizeUserMessage} from "@/ui/views/Assistant/{fragments}/ChatMessage/utils/tokenizeUserMessage"
import {resolveTaskChip} from "@/utils/tasks/resolveTaskChip"
import {makeTask} from "../../../helpers/taskFixtures"

const LIVE_ID = "DT-AbCdEfGhIjKlMnOpQr012"
const SECOND_ID = "DT-abCdEfGhIjKlMnOpQr012"
const DELETED_ID = "DT-DeLeTeDtAsKiD00000001"
const UNKNOWN_ID = "DT-UnKnOwNtAsKiD00000002"

const LIVE_TASKS = new Map([
  [LIVE_ID, makeTask({id: LIVE_ID, status: "in_progress"})],
  [SECOND_ID, makeTask({id: SECOND_ID, status: "done"})],
  [DELETED_ID, makeTask({id: DELETED_ID, status: "todo", deletedAt: "2030-01-02T00:00:00Z"})],
])

const resolveChip = (taskId: string) => resolveTaskChip(taskId, (id) => LIVE_TASKS.get(id) ?? null)

describe("tokenizeUserMessage", () => {
  it("converts live standalone task IDs into chip segments and keeps surrounding text intact", () => {
    const segments = tokenizeUserMessage(`Compare ${LIVE_ID}, ${SECOND_ID}.`, resolveChip)

    expect(segments).toEqual([
      {kind: "text", text: "Compare "},
      {kind: "chip", chip: {id: LIVE_ID, hash: "pQr012", status: "in_progress", icon: "fire", label: "In Progress"}},
      {kind: "text", text: ", "},
      {kind: "chip", chip: {id: SECOND_ID, hash: "pQr012", status: "done", icon: "check-check", label: "Done"}},
      {kind: "text", text: "."},
    ])
  })

  it("keeps deleted, unknown, partial, embedded, and legacy unprefixed IDs as plain text", () => {
    const text = `${DELETED_ID} ${UNKNOWN_ID} ${LIVE_ID.slice(0, -1)} foo-${LIVE_ID} ${LIVE_ID}bar ${LIVE_ID.slice(3)}`
    expect(tokenizeUserMessage(text, resolveChip)).toEqual([{kind: "text", text}])
  })

  it("skips task IDs inside inline code spans and fenced code blocks while converting IDs outside them", () => {
    const text = [
      `Inline \`${LIVE_ID}\` and \`\` \`${LIVE_ID}\` \`\` stay plain.`,
      "```ts",
      LIVE_ID,
      "```",
      "~~~",
      LIVE_ID,
      "~~~",
      `Unclosed \`backtick still links ${LIVE_ID} and ${SECOND_ID}`,
    ].join("\n")

    const segments = tokenizeUserMessage(text, resolveChip)
    const chips = segments.filter((segment) => segment.kind === "chip").map((segment) => segment.chip.id)

    expect(chips).toEqual([LIVE_ID, SECOND_ID])
    expect(segments.map((segment) => (segment.kind === "text" ? segment.text : segment.chip.id)).join("")).toBe(text)
  })
})

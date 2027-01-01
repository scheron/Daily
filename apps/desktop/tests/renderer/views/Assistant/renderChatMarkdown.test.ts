import {describe, expect, it} from "vitest"

import {renderChatMarkdown} from "@/ui/views/Assistant/{fragments}/ChatMessage/{fragments}/ChatMarkdown/utils/renderChatMarkdown"
import {resolveTaskChip} from "@/utils/tasks/resolveTaskChip"
import {makeTask} from "../../../helpers/taskFixtures"

const FIRST_ID = "DT-AbCdEfGhIjKlMnOpQr012"
const SECOND_ID = "DT-abCdEfGhIjKlMnOpQr012"
const DELETED_ID = "DT-DeLeTeDtAsKiD00000001"
const UNKNOWN_ID = "DT-UnKnOwNtAsKiD00000002"

const LIVE_TASKS = new Map([
  [FIRST_ID, makeTask({id: FIRST_ID, status: "in_progress"})],
  [SECOND_ID, makeTask({id: SECOND_ID, status: "done"})],
  [DELETED_ID, makeTask({id: DELETED_ID, status: "todo", deletedAt: "2030-01-02T00:00:00Z"})],
])

const resolveChip = (taskId: string) => resolveTaskChip(taskId, (id) => LIVE_TASKS.get(id) ?? null)

describe("renderChatMarkdown", () => {
  it("escapes raw HTML instead of emitting executable tags", () => {
    const html = renderChatMarkdown('<script>alert("x")</script>')

    expect(html).not.toContain("<script>")
    expect(html).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;")
  })

  it("linkifies bare URLs and converts single newlines into line breaks", () => {
    const html = renderChatMarkdown("visit https://example.com\ntoday")

    expect(html).toContain('<a href="https://example.com">https://example.com</a>')
    expect(html).toContain("<br>")
  })

  it("highlights fenced code for known languages and escapes HTML for unknown ones", () => {
    const highlighted = renderChatMarkdown("```ts\nconst n = 1\n```")
    expect(highlighted).toContain('<pre class="hljs"><code>')
    expect(highlighted).toContain("hljs-keyword")

    const escaped = renderChatMarkdown("```unknownlang\n<b>raw</b>\n```")
    expect(escaped).toContain('<pre class="hljs"><code>&lt;b&gt;raw&lt;/b&gt;\n</code></pre>')
  })

  it("leaves task IDs unlinked and hides daily scheme links when taskLinks is disabled", () => {
    const html = renderChatMarkdown(`Check ${FIRST_ID} and [Open](daily://task/${SECOND_ID})`, {resolveTaskChip: resolveChip})

    expect(html).not.toContain("<a ")
    expect(html).not.toContain("data-task-chip")
    expect(html).toContain(FIRST_ID)
    expect(html).toContain("Open")
  })

  it("keeps linked task titles as readable links without title attributes and renders live standalone IDs as chips across formatting boundaries", () => {
    const html = renderChatMarkdown(
      `[Review](daily://task/${FIRST_ID} "Native tip") and [Missing](daily://task/${DELETED_ID}) and DT-**${FIRST_ID.slice(3)}** and *${SECOND_ID.slice(0, 5)}*${SECOND_ID.slice(5)}.`,
      {taskLinks: true, resolveTaskChip: resolveChip},
    )

    const root = document.createElement("div")
    root.innerHTML = html

    const links = Array.from(root.querySelectorAll("a"))
    expect(links.map((link) => ({href: link.getAttribute("href"), text: link.textContent, title: link.getAttribute("title")}))).toEqual([
      {href: `daily://task/${FIRST_ID}`, text: "Review", title: null},
      {href: `daily://task/${DELETED_ID}`, text: "Missing", title: null},
    ])

    const chips = Array.from(root.querySelectorAll<HTMLElement>("[data-task-chip]"))
    expect(
      chips.map((chip) => ({
        id: chip.dataset.taskChip,
        ariaLabel: chip.getAttribute("aria-label"),
        text: chip.textContent,
      })),
    ).toEqual([
      {id: FIRST_ID, ariaLabel: "Open task pQr012 (In Progress)", text: "pQr012"},
      {id: SECOND_ID, ariaLabel: "Open task pQr012 (Done)", text: "pQr012"},
    ])
    expect(root.textContent).toContain(".")
  })

  it("leaves unknown and deleted standalone task IDs as plain text", () => {
    const html = renderChatMarkdown(`Deleted ${DELETED_ID} and unknown **${UNKNOWN_ID}** stay plain.`, {
      taskLinks: true,
      resolveTaskChip: resolveChip,
    })

    expect(html).not.toContain("data-task-chip")
    expect(html).not.toContain("<a ")
    expect(html).toContain(DELETED_ID)
    expect(html).toContain(`<strong>${UNKNOWN_ID}</strong>`)
  })

  it("strips malformed daily destinations and ignores partial, embedded, code, and already-linked IDs", () => {
    const html = renderChatMarkdown(
      [
        `[Partial](daily://task/${FIRST_ID.slice(0, -1)}) [Query](daily://task/${FIRST_ID}?x=1) [Other](daily://file/DF-1)`,
        `${FIRST_ID.slice(0, -1)} ${FIRST_ID}Long old-${FIRST_ID} prefix**${FIRST_ID}**suffix ${FIRST_ID.slice(3)}`,
        `\`${FIRST_ID}\` [${FIRST_ID}](https://example.com)`,
        `\`\`\`text\n${FIRST_ID}\n\`\`\``,
      ].join("\n\n"),
      {taskLinks: true, resolveTaskChip: resolveChip},
    )

    expect(html).not.toContain("daily://")
    expect(html).not.toContain("data-task-chip")
    expect(html).toContain(`<a href="https://example.com">${FIRST_ID}</a>`)
    expect(html).toContain(`<code>${FIRST_ID}</code>`)
  })
})

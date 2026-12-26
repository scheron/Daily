import {describe, expect, it} from "vitest"

import {renderChatMarkdown} from "@/ui/views/Assistant/{fragments}/ChatMessage/{fragments}/ChatMarkdown/utils/renderChatMarkdown"

const FIRST_ID = "DT-AbCdEfGhIjKlMnOpQr012"
const SECOND_ID = "DT-abCdEfGhIjKlMnOpQr012"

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
    const html = renderChatMarkdown(`Check ${FIRST_ID} and [Open](daily://task/${SECOND_ID})`)

    expect(html).not.toContain("<a ")
    expect(html).toContain(FIRST_ID)
    expect(html).toContain("Open")
  })

  it("links standalone task IDs across formatting boundaries and keeps valid daily task links when taskLinks is enabled", () => {
    const html = renderChatMarkdown(
      `[Review](daily://task/${FIRST_ID}) and DT-**${FIRST_ID.slice(3)}** and *${SECOND_ID.slice(0, 5)}*${SECOND_ID.slice(5)}.`,
      true,
    )

    expect(html).toContain(`<a href="daily://task/${FIRST_ID}">Review</a>`)
    expect(html).toContain(`<a href="daily://task/${FIRST_ID}">DT-<strong>${FIRST_ID.slice(3)}</strong></a>`)
    expect(html).toContain(`<a href="daily://task/${SECOND_ID}"><em>${SECOND_ID.slice(0, 5)}</em>${SECOND_ID.slice(5)}</a>`)
  })

  it("strips malformed daily destinations and ignores partial, embedded, code, and already-linked IDs", () => {
    const html = renderChatMarkdown(
      [
        `[Partial](daily://task/${FIRST_ID.slice(0, -1)}) [Query](daily://task/${FIRST_ID}?x=1) [Other](daily://file/DF-1)`,
        `${FIRST_ID.slice(0, -1)} ${FIRST_ID}Long old-${FIRST_ID} prefix**${FIRST_ID}**suffix`,
        `\`${FIRST_ID}\` [${FIRST_ID}](https://example.com)`,
        `\`\`\`text\n${FIRST_ID}\n\`\`\``,
      ].join("\n\n"),
      true,
    )

    expect(html).not.toContain("daily://")
    expect(html).toContain(`<a href="https://example.com">${FIRST_ID}</a>`)
    expect(html).toContain(`<code>${FIRST_ID}</code>`)
  })
})

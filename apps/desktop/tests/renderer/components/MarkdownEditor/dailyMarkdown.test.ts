import {afterEach, describe, expect, it, vi} from "vitest"

import {extractFileIds} from "@daily/core/utils/files/extractFileIds"

import {createDailyMarkdownExtensions} from "@/ui/common/(editors)/MarkdownEditor/utils/createDailyMarkdownExtensions"
import {Editor} from "@tiptap/core"

import type {Node as ProseMirrorNode} from "@tiptap/pm/model"

describe("Daily Markdown in TipTap", () => {
  const editors: Editor[] = []

  afterEach(() => {
    for (const editor of editors.splice(0)) editor.destroy()
    vi.restoreAllMocks()
  })

  function open(markdown: string) {
    const editor = new Editor({
      content: markdown,
      contentType: "markdown",
      element: document.createElement("div"),
      enableContentCheck: true,
      extensions: createDailyMarkdownExtensions(),
    })
    editors.push(editor)
    return editor
  }

  function appendParagraph(editor: Editor) {
    editor.commands.insertContentAt(editor.state.doc.content.size, {type: "paragraph", content: [{type: "text", text: "Unrelated edit"}]})
    return open(editor.getMarkdown())
  }

  function nodesOfType(editor: Editor, typeName: string): ProseMirrorNode[] {
    const matches: ProseMirrorNode[] = []
    editor.state.doc.descendants((node) => {
      if (node.type.name === typeName) matches.push(node)
    })
    return matches
  }

  it("preserves spaces inside code and escaped pipes in table cells after reopening", () => {
    const editor = open("Before\n\n| Name | Code |\n| :--- | ---: |\n| A \\| B | `a  b` |\n\nAfter")

    const reopened = appendParagraph(editor)
    const cells = nodesOfType(reopened, "tableCell")

    expect(reopened.getJSON().content?.slice(0, -1)).toEqual(editor.getJSON().content?.slice(0, -1))
    expect(cells[0]?.textContent).toBe("A | B")
    expect(cells[1]?.attrs.align).toBe("right")
    expect(cells[1]?.toJSON().content).toEqual([{type: "paragraph", content: [{type: "text", marks: [{type: "code"}], text: "a  b"}]}])
    expect(
      reopened
        .getMarkdown()
        .split("\n")
        .some((line) => line.includes(":---") && line.includes("---:")),
    ).toBe(true)
  })

  it("keeps a line of backticks inside the code block and a later list outside it", () => {
    const editor = open('~~~~typescript caption="example"\nfirst line  \n```\nlast line\n~~~~\n\n1. Outside')

    const reopened = open(editor.getMarkdown())

    expect(reopened.state.doc.child(0).type.name).toBe("codeBlock")
    expect(reopened.state.doc.child(0).textContent).toBe("first line  \n```\nlast line")
    expect(reopened.state.doc.child(0).attrs.language).toBe('typescript caption="example"')
    expect(reopened.state.doc.child(1).type.name).toBe("orderedList")
    expect(reopened.state.doc.child(1).textContent).toBe("Outside")
  })

  it("updates edited code block text and exports the updated fenced block", () => {
    const editor = open("```js\nconst count = 1\n```")

    editor.commands.insertContentAt({from: 1, to: 1 + "const count = 1".length}, "const count = 2")

    expect(editor.state.doc.firstChild?.textContent).toBe("const count = 2")
    expect(editor.getMarkdown()).toBe("```js\nconst count = 2\n```")
  })

  it("exports an unmatched parenthesis in a link destination using valid Markdown", () => {
    const editor = open("[Link](<https://example.test/a(b>)")

    expect(editor.getMarkdown()).toBe("[Link](<https://example.test/a(b>)")
  })

  it("keeps literal HTML and comments visible as text through the round trip", () => {
    const inline = "Text with <b>literal tags</b>."
    const block = '<div class="daily-fixture">Raw HTML</div>'
    const comment = "<!-- keep me -->"
    const markup = '<img src="https://example.test/image.png" alt="literal">'
    const editor = open([inline, block, comment, markup].join("\n\n"))

    const reopened = open(editor.getMarkdown())
    const text = reopened.getText()

    expect(text).toContain(inline)
    expect(text).toContain(block)
    expect(text).toContain(comment)
    expect(text).toContain(markup)
    expect(nodesOfType(reopened, "image")).toEqual([])
  })

  it("preserves standalone and inline Daily attachment links with dimensions", () => {
    const standalone = "![Shot =320x180](daily://file/DF-standalone)"
    const inline = "Before ![Inline =500x169](daily://file/DF-inline) after"
    const editor = open([standalone, inline].join("\n\n"))

    const reopened = open(editor.getMarkdown())

    expect(nodesOfType(reopened, "image").map((node) => node.attrs.src)).toEqual(["daily://file/DF-standalone", "daily://file/DF-inline"])
    expect(reopened.getMarkdown()).toBe([standalone, inline].join("\n\n"))
  })

  it("keeps image labels with escaped brackets and backslashes after an unrelated edit", () => {
    const source = "![a\\]b\\\\c =320x180](daily://file/DF-escaped)"
    const editor = open(source)

    const reopened = appendParagraph(editor)
    const [image] = nodesOfType(reopened, "image")

    expect(image?.attrs.src).toBe("daily://file/DF-escaped")
    expect(image?.attrs.alt).toBe("a]b\\c =320x180")
    expect(extractFileIds(reopened.getMarkdown())).toEqual(["DF-escaped"])
  })

  it("keeps a nested mixed list and its start number after an unrelated edit", () => {
    const editor = open("7. Ordered at seven\n   - Nested bullet\n     - [ ] Pending\n     - [x] Done\n8. Second")
    const before = editor.state.doc.firstChild

    const reopened = appendParagraph(editor)

    expect(reopened.state.doc.firstChild?.toJSON()).toEqual(before?.toJSON())
    expect(reopened.state.doc.firstChild?.attrs.start).toBe(7)
    expect(nodesOfType(reopened, "taskItem").map((node) => node.attrs.checked)).toEqual([false, true])
  })

  it("keeps separated paragraphs and hard line breaks after an unrelated edit", () => {
    const editor = open("Line 1  \nLine 2\n\n\n\nAfter blank lines\\\nLine 4")
    const previousParagraphs = editor.getJSON().content

    const reopened = appendParagraph(editor)

    expect(reopened.getJSON().content?.slice(0, -1)).toEqual(previousParagraphs)
    expect(reopened.getJSON().content?.[0]).toEqual({
      type: "paragraph",
      content: [{type: "text", text: "Line 1"}, {type: "hardBreak"}, {type: "text", text: "Line 2"}],
    })
  })

  it("retains the target and title of a reference link after an unrelated edit", () => {
    const editor = open('[Reference][ref]\n\n[ref]: https://example.test/path "Reference title"')

    const reopened = appendParagraph(editor)
    const linkNode = reopened.getJSON().content?.[0]?.content?.[0]

    expect(linkNode).toEqual({
      type: "text",
      text: "Reference",
      marks: [expect.objectContaining({type: "link", attrs: expect.objectContaining({href: "https://example.test/path", title: "Reference title"})})],
    })
  })

  it("keeps escaped block punctuation as text after an unrelated edit", () => {
    const editor = open("\\# Heading-like text\n\n\\- List-like text\n\n1\\. Ordered-list-like text\n\nNo setext heading\n\\===")
    const previousParagraphs = editor.getJSON().content

    const reopened = appendParagraph(editor)

    expect(reopened.getJSON().content?.slice(0, -1)).toEqual(previousParagraphs)
  })
})

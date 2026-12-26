import {afterEach, describe, expect, it} from "vitest"

import CommentComposer from "@/ui/modules/RightPanel/{fragments}/Comments/{fragments}/CommentComposer.vue"
import {enableAutoUnmount, mount} from "@vue/test-utils"

enableAutoUnmount(afterEach)

describe("CommentComposer", () => {
  it.each(["Send", "Command-Enter"])("submits trimmed text once with %s", async (action) => {
    const wrapper = mount(CommentComposer, {global: {directives: {tooltip: {}}}})
    const input = wrapper.get('[aria-label="Write a comment"]')
    await input.setValue("  a note worth keeping  ")
    if (action === "Send") await wrapper.get('[aria-label="Send comment"]').trigger("click")
    else await input.trigger("keydown", {key: "Enter", code: "Enter", metaKey: true})
    expect(wrapper.emitted("submit")).toEqual([["a note worth keeping"]])
  })

  it("discards the draft on Escape", async () => {
    const wrapper = mount(CommentComposer)
    const input = wrapper.get('[aria-label="Write a comment"]')
    await input.setValue("half a thought")
    await input.trigger("keydown", {key: "Escape", code: "Escape"})
    await input.trigger("keydown", {key: "Enter", code: "Enter", metaKey: true})
    expect(wrapper.emitted("submit")).toBeUndefined()
  })
})

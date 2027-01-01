// @vitest-environment happy-dom
import {defineComponent, h} from "vue"
import {afterEach, beforeEach, describe, expect, it} from "vitest"

import {useBaseModal} from "@/composables/useBaseModal"
import {provideTaskPreviewDismiss, useNestedEditorEscape} from "@/ui/modules/RightPanel/composables/useNestedEditorEscape"
import {nestedTarget} from "@/ui/modules/RightPanel/nestedTarget"
import {enableAutoUnmount, mount} from "@vue/test-utils"

enableAutoUnmount(afterEach)

describe("useNestedEditorEscape", () => {
  beforeEach(() => {
    nestedTarget.value = null
    useBaseModal().stack.value = []
  })

  afterEach(() => {
    nestedTarget.value = null
    useBaseModal().stack.value = []
    document.body.innerHTML = ""
  })

  function mountHarness(dismissPreview: () => boolean) {
    let onEscape!: (event: KeyboardEvent) => void
    const Child = defineComponent({
      setup() {
        onEscape = useNestedEditorEscape()
        return () => h("div")
      },
    })
    const Parent = defineComponent({
      setup() {
        provideTaskPreviewDismiss(dismissPreview)
        return () => h(Child)
      },
    })
    mount(Parent, {attachTo: document.body})
    return onEscape
  }

  it("dismisses a visible task preview before closing the nested editor on Escape", () => {
    let previewVisible = true
    const onEscape = mountHarness(() => {
      if (!previewVisible) return false
      previewVisible = false
      return true
    })
    nestedTarget.value = {kind: "comment", id: "c1"}

    const first = new KeyboardEvent("keydown", {key: "Escape", cancelable: true})
    onEscape(first)
    expect(first.defaultPrevented).toBe(true)
    expect(previewVisible).toBe(false)
    expect(nestedTarget.value).toEqual({kind: "comment", id: "c1"})

    const second = new KeyboardEvent("keydown", {key: "Escape", cancelable: true})
    onEscape(second)
    expect(second.defaultPrevented).toBe(true)
    expect(nestedTarget.value).toBeNull()
  })

  it("ignores Escape when a modal is open", () => {
    const onEscape = mountHarness(() => false)
    nestedTarget.value = {kind: "subtask", id: "s1"}
    useBaseModal().stack.value = [{id: "confirm-unsaved"} as never]

    const event = new KeyboardEvent("keydown", {key: "Escape", cancelable: true})
    onEscape(event)

    expect(event.defaultPrevented).toBe(false)
    expect(nestedTarget.value).toEqual({kind: "subtask", id: "s1"})
  })
})

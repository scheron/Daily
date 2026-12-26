// @vitest-environment happy-dom
// @ts-nocheck
import {defineComponent} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it} from "vitest"

import {flushPromises, mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"
import {makeTask} from "../../../helpers/taskFixtures"

describe("useEditorShortcuts", () => {
  let wrapper = null

  beforeEach(() => {
    mockBridgeIPC()
    setActivePinia(createPinia())
  })

  afterEach(async () => {
    wrapper?.unmount()
    wrapper = null
    const {openedSubtaskId, useSubtaskEditorOpen} =
      await import("../../../../src/renderer/src/ui/modules/RightPanel/composables/useSubtaskEditorOpen")
    openedSubtaskId.value = null
    useSubtaskEditorOpen().value = false
  })

  async function setup() {
    const {useTasksStore} = await import("../../../../src/renderer/src/stores/tasks")
    const {useTaskEditorStore} = await import("../../../../src/renderer/src/stores/task-editor")
    const {useEditorShortcuts} = await import("../../../../src/renderer/src/ui/modules/RightPanel/composables/useEditorShortcuts")
    const {openedSubtaskId, useSubtaskEditorOpen} =
      await import("../../../../src/renderer/src/ui/modules/RightPanel/composables/useSubtaskEditorOpen")

    const task = makeTask({id: "task-1"})
    useTasksStore().tasks = [task]
    const editor = useTaskEditorStore()
    editor.open(task.id)

    wrapper = mount(defineComponent({setup: () => (useEditorShortcuts(), {}), template: "<div />"}))
    return {editor, openedSubtaskId, isSubtaskEditorOpen: useSubtaskEditorOpen()}
  }

  async function pressEscape() {
    window.dispatchEvent(new KeyboardEvent("keydown", {key: "Escape", code: "Escape", cancelable: true}))
    await flushPromises()
  }

  it("closes the panel on Escape", async () => {
    const {editor, isSubtaskEditorOpen} = await setup()
    isSubtaskEditorOpen.value = false

    await pressEscape()

    expect(editor.isOpen).toBe(false)
  })

  it("leaves Escape alone while an inline subtask editor is open", async () => {
    const {editor, isSubtaskEditorOpen} = await setup()
    isSubtaskEditorOpen.value = true

    await pressEscape()

    expect(editor.isOpen).toBe(true)
  })

  it("goes back from a subtask view on Escape and closes the panel on the next Escape", async () => {
    const {editor, openedSubtaskId} = await setup()
    openedSubtaskId.value = "s1"

    await pressEscape()
    expect(openedSubtaskId.value).toBeNull()
    expect(editor.isOpen).toBe(true)

    await pressEscape()
    expect(editor.isOpen).toBe(false)
  })
})

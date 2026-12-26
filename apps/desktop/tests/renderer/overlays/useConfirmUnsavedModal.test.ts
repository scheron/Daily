import {effectScope} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"

import {useBaseModal} from "@/composables/useBaseModal"
import {useTaskEditorStore} from "@/stores/task-editor"
import {useConfirmUnsavedModal} from "@/ui/overlays/ConfirmUnsavedModal"
import {mockBridgeIPC} from "../../helpers/bridgeIPC"

import type {ModalItem} from "@/types/modal"
import type {EffectScope} from "vue"

type ConfirmModalProps = {
  canSave: boolean
  onSave: () => Promise<void>
  onDiscard: () => void
  onCancel: () => void
  onClose: () => void
}

describe("useConfirmUnsavedModal", () => {
  let scope: EffectScope | null = null
  let bridge: ReturnType<typeof mockBridgeIPC>

  beforeEach(() => {
    bridge = mockBridgeIPC({
      "tasks:create": vi.fn().mockResolvedValue({}),
      "subtasks:create": vi.fn(async (taskId: string, content: string) => ({
        subtasks: {
          upserted: [
            {
              id: "sub-1",
              taskId,
              content,
              done: false,
              orderKey: "a0",
              createdAt: "2026-01-01T00:00:00.000Z",
              updatedAt: "2026-01-01T00:00:00.000Z",
              deletedAt: null,
            },
          ],
        },
      })),
    })
    setActivePinia(createPinia())
    useBaseModal().stack.value.splice(0)
  })

  afterEach(() => {
    scope?.stop()
    scope = null
    useBaseModal().stack.value.splice(0)
    vi.restoreAllMocks()
  })

  function openModal(content: string, options?: {deferDiscard?: boolean}) {
    const editor = useTaskEditorStore()
    editor.openNew({branchId: "main", milestoneId: null})
    editor.patch({content})
    editor.addPendingSubtask("a")

    let modal!: ReturnType<typeof useConfirmUnsavedModal>
    scope = effectScope()
    scope.run(() => {
      modal = useConfirmUnsavedModal(options)
    })

    const promise = modal.open()
    const item = useBaseModal().stack.value.at(-1) as ModalItem | undefined
    const props = item?.props as ConfirmModalProps | undefined
    return {editor, promise, item, props}
  }

  it("resolves true immediately without pushing a modal when the draft is clean", async () => {
    const editor = useTaskEditorStore()
    editor.openNew({branchId: "main", milestoneId: null})

    let modal!: ReturnType<typeof useConfirmUnsavedModal>
    scope = effectScope()
    scope.run(() => {
      modal = useConfirmUnsavedModal()
    })

    await expect(modal.open()).resolves.toBe(true)
    expect(useBaseModal().stack.value).toHaveLength(0)
  })

  it("disables saving when the draft has no description and ignores onSave", async () => {
    const {item, props, promise} = openModal("  ")

    expect(props?.canSave).toBe(false)
    await props?.onSave()

    expect(bridge["tasks:create"]).not.toHaveBeenCalled()
    expect(item?.closing).toBe(false)

    props?.onCancel()
    await expect(promise).resolves.toBe(false)
  })

  it("saves a draft with a description through BridgeIPC, marks the modal closing, and resolves true", async () => {
    const {item, props, promise} = openModal("text")

    expect(props?.canSave).toBe(true)
    await props?.onSave()

    expect(bridge["tasks:create"]).toHaveBeenCalledWith(expect.objectContaining({content: "text", branchId: "main"}))
    expect(item?.closing).toBe(true)
    await expect(promise).resolves.toBe(true)
  })

  it("discards unsaved changes on onDiscard by default and resolves true", async () => {
    const {editor, item, props, promise} = openModal("draft")

    props?.onDiscard()

    expect(editor.isOpen).toBe(false)
    expect(item?.closing).toBe(true)
    await expect(promise).resolves.toBe(true)
  })

  it("keeps the dirty draft intact on onDiscard when deferDiscard is true", async () => {
    const {editor, item, props, promise} = openModal("draft", {deferDiscard: true})

    props?.onDiscard()

    expect(editor.isOpen).toBe(true)
    expect(editor.draft?.content).toBe("draft")
    expect(item?.closing).toBe(true)
    await expect(promise).resolves.toBe(true)
  })

  it.each(["onCancel", "onClose"] as const)("keeps the draft intact and resolves false when %s is invoked", async (callback) => {
    const {editor, item, props, promise} = openModal("draft")

    props?.[callback]()

    expect(editor.isOpen).toBe(true)
    expect(editor.draft?.content).toBe("draft")
    expect(item?.closing).toBe(true)
    await expect(promise).resolves.toBe(false)
  })
})

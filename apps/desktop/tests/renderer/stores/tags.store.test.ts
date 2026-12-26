// @ts-nocheck
import {createPinia, setActivePinia} from "pinia"
import {beforeEach, describe, expect, it, vi} from "vitest"

import {useTagsStore} from "../../../src/renderer/src/stores/tags"
import {mockBridgeIPC} from "../../helpers/bridgeIPC"

function makeTag(overrides = {}) {
  return {id: "tag-1", name: "Work", color: "#000", createdAt: "", updatedAt: "", deletedAt: null, ...overrides}
}

describe("tagsStore", () => {
  let bridge

  beforeEach(() => {
    bridge = mockBridgeIPC({
      "tags:get-many": vi.fn().mockResolvedValue([]),
      "tags:create": vi.fn(),
      "tags:delete": vi.fn().mockResolvedValue(true),
    })
    setActivePinia(createPinia())
  })

  it("createTag pushes to local array", async () => {
    const tag = makeTag()
    bridge["tags:create"].mockResolvedValueOnce(tag)

    const store = useTagsStore()
    await store.createTag("Work", "#000")

    expect(store.tags).toHaveLength(1)
    expect(store.tagsMap.get("tag-1")).toBeTruthy()
  })

  it("keeps a created tag once when the storage broadcast lands before the create call resolves", async () => {
    const tag = makeTag({branchId: "main"})
    let onStorageChanged = null

    bridge = mockBridgeIPC({
      "storage:on-changed": vi.fn((handler) => (onStorageChanged = handler)),
      "tags:create": vi.fn(async () => {
        onStorageChanged({tags: {upserted: [tag]}})
        return tag
      }),
    })

    const {useStorageChangesStore} = await import("../../../src/renderer/src/stores/storage-changes")
    useStorageChangesStore()

    const store = useTagsStore()
    await store.createTag("Work", "#000", "main")

    expect(store.tags).toHaveLength(1)
  })

  it("deleteTag removes from local array", async () => {
    bridge["tags:create"].mockResolvedValueOnce(makeTag())

    const store = useTagsStore()
    await store.createTag("Work", "#000")
    await store.deleteTag("tag-1")

    expect(store.tags).toHaveLength(0)
  })
})

// @ts-nocheck
import {createPinia, setActivePinia} from "pinia"
import {beforeEach, describe, expect, it, vi} from "vitest"

import {mockBridgeIPC} from "../../helpers/bridgeIPC"

function makeBranch(overrides = {}) {
  return {id: "branch-1", name: "Feature", createdAt: "", updatedAt: "", deletedAt: null, ...overrides}
}

describe("branchesStore", () => {
  let bridge

  beforeEach(() => {
    bridge = mockBridgeIPC({
      "branches:get-many": vi.fn().mockResolvedValue([]),
      "branches:create": vi.fn(),
      "branches:update": vi.fn(),
      "branches:delete": vi.fn().mockResolvedValue(true),
      "branches:set-active": vi.fn().mockResolvedValue(undefined),
    })
    setActivePinia(createPinia())
  })

  async function getStore() {
    const {useBranchesStore} = await import("../../../src/renderer/src/stores/branches")
    const store = useBranchesStore()
    await new Promise((r) => setTimeout(r, 0))
    return store
  }

  it("createBranch rejects empty name", async () => {
    const store = await getStore()
    const result = await store.createBranch("   ")

    expect(result).toBeNull()
    expect(bridge["branches:create"]).not.toHaveBeenCalled()
  })

  it("createBranch trims name, makes one call and reads no list", async () => {
    const branch = makeBranch({name: "Feature"})
    bridge["branches:create"].mockResolvedValueOnce(branch)

    const store = await getStore()
    const result = await store.createBranch("  Feature  ")

    expect(result.name).toBe("Feature")
    expect(bridge["branches:create"]).toHaveBeenCalledWith({name: "Feature", description: ""})
    expect(bridge["branches:create"]).toHaveBeenCalledTimes(1)
    expect(bridge["branches:get-many"]).not.toHaveBeenCalled()
  })

  it("updateBranchName makes one call and reads no list", async () => {
    const branch = makeBranch({name: "Renamed"})
    bridge["branches:update"].mockResolvedValueOnce(branch)

    const store = await getStore()
    const result = await store.updateBranchName("branch-1", "Renamed")

    expect(result.name).toBe("Renamed")
    expect(bridge["branches:update"]).toHaveBeenCalledWith("branch-1", {name: "Renamed"})
    expect(bridge["branches:update"]).toHaveBeenCalledTimes(1)
    expect(bridge["branches:get-many"]).not.toHaveBeenCalled()
  })

  it("updateBranchDescription makes one call and reads no list", async () => {
    const branch = makeBranch({description: "New description"})
    bridge["branches:update"].mockResolvedValueOnce(branch)

    const store = await getStore()
    const result = await store.updateBranchDescription("branch-1", "New description")

    expect(result.description).toBe("New description")
    expect(bridge["branches:update"]).toHaveBeenCalledWith("branch-1", {description: "New description"})
    expect(bridge["branches:update"]).toHaveBeenCalledTimes(1)
    expect(bridge["branches:get-many"]).not.toHaveBeenCalled()
  })

  it("deleteBranch makes one call and reads no list", async () => {
    const store = await getStore()
    const result = await store.deleteBranch("branch-1")

    expect(result).toBe(true)
    expect(bridge["branches:delete"]).toHaveBeenCalledTimes(1)
    expect(bridge["branches:get-many"]).not.toHaveBeenCalled()
  })

  it("orderedBranches puts main first and sorts the rest by name case-insensitive", async () => {
    bridge["branches:get-many"].mockResolvedValueOnce([
      makeBranch({id: "b", name: "Zebra"}),
      makeBranch({id: "main", name: "Main"}),
      makeBranch({id: "a", name: "alpha"}),
    ])

    const store = await getStore()
    await store.getBranchList()

    expect(store.orderedBranches.map((b) => b.name)).toEqual(["Main", "alpha", "Zebra"])
  })

  it("deleteBranch revalidates settings", async () => {
    const store = await getStore()
    bridge["settings:load"].mockClear()
    await store.deleteBranch("branch-1")

    expect(bridge["settings:load"]).toHaveBeenCalledTimes(1)
  })
})

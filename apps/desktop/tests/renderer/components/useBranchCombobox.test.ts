import {ref} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {beforeEach, describe, expect, it, vi} from "vitest"

import {useBranchCombobox} from "@/composables/useBranchCombobox"
import {useBranchesStore} from "@/stores/branches"
import {mockBridgeIPC} from "../../helpers/bridgeIPC"

import type {Branch} from "@daily/protocol"

function makeBranch(overrides: Partial<Branch> = {}): Branch {
  return {
    id: "main",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    deletedAt: null,
    name: "Main",
    description: "",
    ...overrides,
  }
}

describe("useBranchCombobox", () => {
  let bridge: ReturnType<typeof mockBridgeIPC>

  beforeEach(() => {
    bridge = mockBridgeIPC({
      "branches:create": vi.fn(async (draft: Partial<Branch>) => makeBranch({...draft, id: "p-new"})),
    })
    setActivePinia(createPinia())
  })

  it("lists main first as No project, orders projects alphabetically, and prepends All projects only when enabled", () => {
    useBranchesStore().branches = [makeBranch({id: "work", name: "Work"}), makeBranch(), makeBranch({id: "leki", name: "Leki"})]
    const hasAllProjects = ref(false)
    const combobox = useBranchCombobox({
      selectedId: "leki",
      hasAllProjects,
      onSelect: vi.fn(),
      onSelectAll: vi.fn(),
      onClose: vi.fn(),
    })

    expect(combobox.rows.value.map(combobox.getRowLabel)).toEqual(["No project", "Leki", "Work"])
    expect(combobox.rows.value.map(combobox.getRowKey)).toEqual(["main", "leki", "work"])

    hasAllProjects.value = true
    expect(combobox.rows.value.map(combobox.getRowLabel)).toEqual(["All projects", "No project", "Leki", "Work"])
    expect(combobox.rows.value.map(combobox.getRowKey)).toEqual(["all-projects", "main", "leki", "work"])
  })

  it("prefers selectedIds over selectedId and marks every row when isAllProjectsSelected is active", () => {
    useBranchesStore().branches = [makeBranch(), makeBranch({id: "leki", name: "Leki"}), makeBranch({id: "work", name: "Work"})]
    const selectedIds = ref<readonly string[] | undefined>(undefined)
    const isAllProjectsSelected = ref(false)
    const combobox = useBranchCombobox({
      selectedId: "leki",
      selectedIds,
      hasAllProjects: true,
      isAllProjectsSelected,
      onSelect: vi.fn(),
      onSelectAll: vi.fn(),
      onClose: vi.fn(),
    })

    expect(combobox.rows.value.map(combobox.isRowSelected)).toEqual([false, false, true, false])

    selectedIds.value = ["main", "work"]
    expect(combobox.rows.value.map(combobox.isRowSelected)).toEqual([false, true, false, true])

    isAllProjectsSelected.value = true
    expect(combobox.rows.value.map(combobox.isRowSelected)).toEqual([true, true, true, true])
  })

  it("enables cmd-click multi-select only for project rows when isMultiSelect is enabled", () => {
    useBranchesStore().branches = [makeBranch(), makeBranch({id: "leki", name: "Leki"})]
    const isMultiSelect = ref(true)
    const onSelect = vi.fn()
    const onSelectAll = vi.fn()
    const combobox = useBranchCombobox({
      selectedId: "main",
      hasAllProjects: true,
      isMultiSelect,
      onSelect,
      onSelectAll,
      onClose: vi.fn(),
    })

    const [allRow, , lekiRow] = combobox.rows.value

    expect(combobox.isMultiClick(allRow, {metaKey: true})).toBe(false)
    expect(combobox.isMultiClick(lekiRow, {metaKey: true})).toBe(true)
    expect(combobox.isMultiClick(lekiRow, {metaKey: false})).toBe(false)

    combobox.onSelect(lekiRow, {metaKey: true})
    expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({id: "leki"}), {isMulti: true})

    combobox.onSelect(lekiRow)
    expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({id: "leki"}), {isMulti: false})

    combobox.onSelect(allRow)
    expect(onSelectAll).toHaveBeenCalledTimes(1)

    isMultiSelect.value = false
    expect(combobox.isMultiClick(lekiRow, {metaKey: true})).toBe(false)
    combobox.onSelect(lekiRow, {metaKey: true})
    expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({id: "leki"}), {isMulti: false})
  })

  it("trims the query, creates a project via IPC, selects it before closing, and skips blank or failed creates", async () => {
    const events: string[] = []
    const onSelect = vi.fn(() => events.push("select"))
    const onClose = vi.fn(() => events.push("close"))
    const combobox = useBranchCombobox({
      selectedId: "main",
      onSelect,
      onSelectAll: vi.fn(),
      onClose,
    })

    combobox.query.value = "   "
    await combobox.onCreate()
    expect(bridge["branches:create"]).not.toHaveBeenCalled()

    combobox.query.value = "  Work  "
    await combobox.onCreate()
    expect(bridge["branches:create"]).toHaveBeenCalledWith({name: "Work", description: ""})
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({id: "p-new", name: "Work"}), {isMulti: false})
    expect(events).toEqual(["select", "close"])

    bridge["branches:create"].mockResolvedValueOnce(null)
    combobox.query.value = "Broken"
    await combobox.onCreate()
    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(bridge["toast:publish"]).toHaveBeenCalledWith({type: "error", message: "Failed to create project"})
  })
})

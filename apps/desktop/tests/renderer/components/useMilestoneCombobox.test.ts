import {ref} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {beforeEach, describe, expect, it, vi} from "vitest"

import {useMilestoneCombobox} from "@/composables/useMilestoneCombobox"
import {useMilestonesStore} from "@/stores/milestones"
import {mockBridgeIPC} from "../../helpers/bridgeIPC"
import {makeTask} from "../../helpers/taskFixtures"

import type {Milestone} from "@daily/protocol"

function makeMilestone(overrides: Partial<Milestone> = {}): Milestone {
  return {
    id: "milestone-1",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    deletedAt: null,
    branchId: "main",
    name: "Launch",
    description: "",
    targetDate: null,
    orderIndex: 1024,
    ...overrides,
  }
}

describe("useMilestoneCombobox", () => {
  let bridge: ReturnType<typeof mockBridgeIPC>
  let createMilestoneMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    createMilestoneMock = vi.fn(async (draft: Partial<Milestone>) => ({
      milestones: {upserted: [makeMilestone({...draft, id: "m-new"})]},
    }))
    bridge = mockBridgeIPC({
      "milestones:create": createMilestoneMock,
    })
    setActivePinia(createPinia())
  })

  it("lists No milestone first followed by sorted milestones belonging to the task branch", () => {
    useMilestonesStore().milestones = [
      makeMilestone({id: "m-later", name: "Beta", orderIndex: 2048, branchId: "main"}),
      makeMilestone({id: "m-other", name: "Other branch", orderIndex: 512, branchId: "work"}),
      makeMilestone({id: "m-first", name: "Alpha", orderIndex: 1024, branchId: "main"}),
    ]
    const combobox = useMilestoneCombobox({
      task: makeTask({branchId: "main", milestoneId: null}),
      onUpdate: vi.fn(),
      onClose: vi.fn(),
    })

    expect(combobox.rows.value.map(combobox.getRowLabel)).toEqual(["No milestone", "Alpha", "Beta"])
    expect(combobox.rows.value.map(combobox.getRowKey)).toEqual(["none", "m-first", "m-later"])
    expect(combobox.rows.value.map(combobox.isSelected)).toEqual([true, false, false])
  })

  it("updates on row change and suppresses re-selecting the active row", () => {
    useMilestonesStore().milestones = [makeMilestone({id: "milestone-1", name: "Launch"})]
    const task = ref(makeTask({milestoneId: "milestone-1"}))
    const onUpdate = vi.fn()
    const combobox = useMilestoneCombobox({
      task,
      onUpdate,
      onClose: vi.fn(),
    })

    const [noneRow, launchRow] = combobox.rows.value
    expect(combobox.rows.value.map(combobox.isSelected)).toEqual([false, true])

    combobox.selectRow(launchRow)
    expect(onUpdate).not.toHaveBeenCalled()

    combobox.selectRow(noneRow)
    expect(onUpdate).toHaveBeenCalledWith(null)

    task.value = makeTask({milestoneId: null})
    combobox.selectRow(noneRow)
    expect(onUpdate).toHaveBeenCalledTimes(1)

    combobox.selectRow(launchRow)
    expect(onUpdate).toHaveBeenLastCalledWith("milestone-1")
  })

  it("creates a trimmed milestone in the task branch, updates before closing, and skips blank or failed creates", async () => {
    const events: string[] = []
    const onUpdate = vi.fn(() => events.push("update"))
    const onClose = vi.fn(() => events.push("close"))
    const combobox = useMilestoneCombobox({
      task: makeTask({branchId: "work"}),
      onUpdate,
      onClose,
    })

    combobox.query.value = "   "
    await combobox.createMilestone()
    expect(createMilestoneMock).not.toHaveBeenCalled()

    combobox.query.value = "  Launch  "
    await combobox.createMilestone()
    expect(createMilestoneMock).toHaveBeenCalledWith(expect.objectContaining({name: "Launch", branchId: "work", targetDate: null}))
    expect(onUpdate).toHaveBeenCalledWith("m-new")
    expect(events).toEqual(["update", "close"])

    createMilestoneMock.mockResolvedValueOnce({milestones: {upserted: []}})
    combobox.query.value = "Broken"
    await combobox.createMilestone()
    expect(onUpdate).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(bridge["toast:publish"]).toHaveBeenCalledWith({type: "error", message: "Failed to create milestone"})
  })
})

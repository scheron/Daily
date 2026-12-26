import {createPinia, setActivePinia} from "pinia"
import {beforeEach, describe, expect, it} from "vitest"

import {useTaskRelationsStore} from "@/stores/task-relations"
import {useTasksStore} from "@/stores/tasks"
import {toRelationChipLabel} from "@/ui/modules/TaskBoard/{fragments}/TaskCard/{fragments}/RelationChip/utils/toRelationChipLabel"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"
import {makeTask} from "../../../helpers/taskFixtures"

import type {TaskRelation} from "@daily/protocol"

function makeRelation(blockerId: string, blockedId: string, id = `${blockerId}-${blockedId}`): TaskRelation {
  return {
    id,
    blockerId,
    blockedId,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    deletedAt: null,
  }
}

describe("toRelationChipLabel", () => {
  beforeEach(() => {
    mockBridgeIPC()
    setActivePinia(createPinia())
  })

  it("formats labels for blocked-by, blocks, and linked chips", () => {
    expect(toRelationChipLabel({kind: "blocked-by", count: 2})).toBe("Blocked by 2")
    expect(toRelationChipLabel({kind: "blocks", count: 1})).toBe("Blocks 1")
    expect(toRelationChipLabel({kind: "linked", count: 3})).toBe("Linked 3")
  })

  it("derives the accessible label from the task relations store chip", () => {
    useTasksStore().tasks = [makeTask({id: "A"}), makeTask({id: "B"}), makeTask({id: "C"})]
    useTaskRelationsStore().relations = [makeRelation("B", "A"), makeRelation("C", "A")]

    const blockedChip = useTaskRelationsStore().chipByTaskId.get("A")
    expect(blockedChip).toEqual({kind: "blocked-by", count: 2})
    expect(toRelationChipLabel(blockedChip!)).toBe("Blocked by 2")

    const blockerChip = useTaskRelationsStore().chipByTaskId.get("B")
    expect(blockerChip).toEqual({kind: "blocks", count: 1})
    expect(toRelationChipLabel(blockerChip!)).toBe("Blocks 1")
  })
})

import {defineComponent, h} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {expect, it, onTestFinished, vi} from "vitest"

import {useTaskEditorStore} from "@/stores/task-editor"
import {useTasksStore} from "@/stores/tasks"
import {useSubtaskWrite} from "@/ui/modules/RightPanel/{fragments}/SubtaskView/composables/useSubtaskWrite"
import {mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"
import {makeSubtask, makeTask} from "../../../helpers/taskFixtures"

it("blocks pending subtask edits during a deletion retry and saves edits after it fails [task-editor#subtask-draft]", async () => {
  const child = makeSubtask({content: "Child"})
  const retrying = Promise.withResolvers<never>()
  const bridge = mockBridgeIPC({
    "subtasks:get-by-task": vi.fn().mockResolvedValue([]),
    "subtasks:create": vi.fn().mockResolvedValue({subtasks: {upserted: [child]}}),
    "subtasks:update": vi
      .fn()
      .mockRejectedValueOnce(new Error("Completion failed"))
      .mockResolvedValue({subtasks: {upserted: [{...child, content: "Revised", done: true}]}}),
    "subtasks:delete": vi
      .fn()
      .mockRejectedValueOnce(new Error("Delete failed"))
      .mockImplementationOnce(() => retrying.promise)
      .mockResolvedValue({subtasks: {removed: [child.id]}}),
  })
  setActivePinia(createPinia())
  vi.spyOn(useTasksStore(), "createTask").mockResolvedValue(makeTask({id: child.taskId}))
  const store = useTaskEditorStore()
  store.openNew({branchId: "main", milestoneId: null})
  store.patch({content: "Parent"})
  store.addPendingSubtask(child.content)
  const id = store.pendingSubtasks[0].id
  store.updatePendingSubtask(id, {done: true})
  expect(await store.commit()).toBe(false)
  expect(await store.removePendingSubtask(id)).toBe(false)

  let write!: ReturnType<typeof useSubtaskWrite>
  const wrapper = mount(
    defineComponent({
      setup() {
        write = useSubtaskWrite(id)
        return () => h("div")
      },
    }),
  )
  onTestFinished(() => wrapper.unmount())
  const save = store.commit()
  await vi.waitFor(() => expect(bridge["subtasks:delete"]).toHaveBeenCalledTimes(2))
  expect(write.isDeleting.value).toBe(true)
  write.onContentChange("Typed while deleting")
  await write.flush()
  const contentWhileDeleting = write.content.value
  retrying.reject(new Error("Retry failed"))
  expect(await save).toBe(false)

  expect(contentWhileDeleting).toBe("Child")
  expect(write.isDeleting.value).toBe(false)
  write.onContentChange("Revised")
  expect(await write.flush()).toBe(true)
  expect(store.pendingSubtasks[0].content).toBe("Revised")
  expect(await store.commit()).toBe(true)
  expect(bridge["subtasks:update"]).toHaveBeenLastCalledWith(child.id, {content: "Revised", done: true})
  expect(bridge["subtasks:delete"]).toHaveBeenCalledTimes(2)
})

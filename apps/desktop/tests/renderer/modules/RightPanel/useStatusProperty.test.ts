import {createPinia, setActivePinia} from "pinia"
import {beforeEach, describe, expect, it, vi} from "vitest"

import {useSettingsStore} from "@/stores/settings"
import {useTaskEditorStore} from "@/stores/task-editor"
import {useTasksStore} from "@/stores/tasks"
import {useStatusProperty} from "@/ui/modules/RightPanel/{fragments}/Details/composables/useStatusProperty"
import {flushPromises} from "@vue/test-utils"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"
import {makeTask} from "../../../helpers/taskFixtures"

import type {SettingsView, TaskStatus} from "@daily/protocol"

describe("useStatusProperty", () => {
  beforeEach(() => {
    mockBridgeIPC({"tasks:update": vi.fn().mockResolvedValue({})})
    setActivePinia(createPinia())
  })

  async function setup(status: TaskStatus) {
    const settings = useSettingsStore()
    await flushPromises()
    const tasks = useTasksStore()
    const task = makeTask({status})
    tasks.tasks = [task]
    const editor = useTaskEditorStore()
    await editor.open(task.id)
    editor.patch({content: "Unsaved work"})
    const statusProperty = useStatusProperty(() => editor.draft?.status ?? task.status)
    return {statusProperty, settings, tasks, editor}
  }

  it.each([
    {status: "ready_for_agent" as const, groupedStatus: "backlog" as const, groupedLabel: "Backlog", actualLabel: "Ready for Agent"},
    {status: "ready_to_merge" as const, groupedStatus: "in_progress" as const, groupedLabel: "In Progress", actualLabel: "Ready to Merge"},
  ])(
    "groups $status in Default and restores its true selection in Agents without changing the task or draft",
    async ({status, groupedStatus, groupedLabel, actualLabel}) => {
      const {statusProperty, settings, tasks, editor} = await setup(status)
      const storedTask = makeTask({status})
      const draft = editor.draft

      expect(statusProperty.options.value.map((option) => option.label)).toEqual(["Backlog", "To Do", "In Progress", "Done", "Cancelled"])
      expect(statusProperty.activeStatus.value).toBe(groupedStatus)
      expect(statusProperty.active.value.label).toBe(groupedLabel)

      settings.updateSettings({appearance: {boardMode: "agents"}} as Partial<SettingsView>)

      expect(statusProperty.options.value.map((option) => option.label)).toEqual([
        "Backlog",
        "To Do",
        "Ready for Agent",
        "In Progress",
        "Ready to Merge",
        "Done",
        "Cancelled",
      ])
      expect(statusProperty.activeStatus.value).toBe(status)
      expect(statusProperty.active.value.label).toBe(actualLabel)

      settings.updateSettings({appearance: {boardMode: "normal"}} as Partial<SettingsView>)

      expect(statusProperty.activeStatus.value).toBe(groupedStatus)
      expect(statusProperty.active.value.label).toBe(groupedLabel)
      expect(tasks.tasks).toEqual([storedTask])
      expect(editor.draft).toBe(draft)
      expect(editor.draft).toMatchObject({status, scheduled: {date: "2030-01-02"}, content: "Unsaved work"})
      expect(editor.isDirty).toBe(true)
      await settings.flush()
    },
  )

  it("keeps an actual status click unchanged and commits an explicit Backlog choice from grouped readiness with its day cleared", async () => {
    const {statusProperty, settings, tasks, editor} = await setup("ready_for_agent")
    settings.updateSettings({appearance: {boardMode: "agents"}} as Partial<SettingsView>)
    const draft = editor.draft

    statusProperty.selectStatus("ready_for_agent")

    expect(editor.draft).toBe(draft)

    settings.updateSettings({appearance: {boardMode: "normal"}} as Partial<SettingsView>)
    statusProperty.selectStatus("backlog")

    expect(editor.draft).toMatchObject({status: "backlog", scheduled: null, content: "Unsaved work"})
    expect(tasks.tasks[0]).toMatchObject({status: "ready_for_agent", scheduled: {date: "2030-01-02"}, orderIndex: 1024})

    await editor.commit()

    expect(tasks.tasks[0]).toMatchObject({status: "backlog", scheduled: null, content: "Unsaved work", orderIndex: 1024})
    expect(editor.isDirty).toBe(false)
    await settings.flush()
  })
})

import {defineComponent, h} from "vue"
import {Settings} from "luxon"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"

import {useTaskEditorStore} from "@/stores/task-editor"
import {useTasksStore} from "@/stores/tasks"
import {useTaskActivity} from "@/ui/modules/RightPanel/{fragments}/Comments/composables/useTaskActivity"
import {toActivityDateLabel} from "@/ui/modules/RightPanel/{fragments}/Comments/utils/toActivityDateLabel"
import {useTaskComments} from "@/ui/modules/RightPanel/composables/useTaskComments"
import {enableAutoUnmount, flushPromises, mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"
import {makeTask, makeTaskComment, makeTaskEvent} from "../../../helpers/taskFixtures"

import type {TaskComment, TaskEvent} from "@daily/protocol"

enableAutoUnmount(afterEach)

describe("useTaskActivity", () => {
  let previousZone: typeof Settings.defaultZone

  beforeEach(() => {
    previousZone = Settings.defaultZone
    Settings.defaultZone = "Asia/Vladivostok"
    vi.setSystemTime(new Date("2026-11-06T14:00:00.000Z"))
    setActivePinia(createPinia())
  })

  afterEach(() => {
    Settings.defaultZone = previousZone
    vi.useRealTimers()
  })

  async function setup(comments: TaskComment[], history: TaskEvent[] | Promise<TaskEvent[]> = []) {
    const bridge = mockBridgeIPC({
      "tasks:get-one": vi.fn(async (id: string) => makeTask({id})),
      "activity:get-by-task": vi.fn(async (id: string) => (id === "task-1" ? history : [makeTaskEvent({id: "next", taskId: id})])),
      "comments:get-by-task": vi.fn(async (id: string) => comments.filter((comment) => comment.taskId === id)),
      "comments:create": vi.fn(async (taskId: string, content: string) => ({
        comments: {upserted: [makeTaskComment({id: "new", taskId, content, createdAt: "2026-01-01T12:00:00.000Z"})]},
      })),
      "comments:delete": vi.fn(async (id: string) => ({comments: {removed: [id]}})),
    })
    useTasksStore().tasks = [makeTask(), makeTask({id: "task-2"})]
    const editor = useTaskEditorStore()
    await editor.open("task-1")

    let activity!: ReturnType<typeof useTaskActivity>
    let thread!: ReturnType<typeof useTaskComments>
    mount(
      defineComponent({
        setup() {
          activity = useTaskActivity()
          thread = useTaskComments()
          return () => h("div")
        },
      }),
    )
    await flushPromises()

    function ids() {
      return activity.days.value.flatMap((group) => group.entries.map((item) => item.comment?.id ?? item.event?.id))
    }

    return {...activity, ids, editor, bridge, thread}
  }

  it("mixes entries by instant and groups them across local midnight and New Year", async () => {
    const {days, ids, isNewestFirst, isOnlyComments} = await setup(
      [
        makeTaskComment({id: "before", createdAt: "2026-12-31T13:59:00.000Z"}),
        makeTaskComment({id: "after", createdAt: "2026-12-31T14:01:00.000Z"}),
        makeTaskComment({id: "offset", createdAt: "2027-01-01T04:00:00+14:00"}),
      ],
      [makeTaskEvent({id: "between", createdAt: "2026-12-31T14:00:30.000Z"}), makeTaskEvent({id: "earlier", createdAt: "2026-12-30T09:00:00.000Z"})],
    )
    expect(days.value.map((group) => group.day)).toEqual(["2027-01-01", "2026-12-31", "2026-12-30"])
    expect(days.value[0].entries).toHaveLength(3)
    expect(ids()).toEqual(["after", "between", "offset", "before", "earlier"])
    isNewestFirst.value = false
    expect(ids()).toEqual(["earlier", "before", "offset", "between", "after"])
    isOnlyComments.value = true
    expect(days.value.map((group) => group.day)).toEqual(["2026-12-31", "2027-01-01"])
    expect(ids()).toEqual(["before", "offset", "after"])
    isNewestFirst.value = true
    expect(ids()).toEqual(["after", "offset", "before"])
  })

  it("orders simultaneous history by sequence and breaks ties by id", async () => {
    const createdAt = "2026-01-01T09:00:00.000Z"
    const {ids, isNewestFirst} = await setup(
      [makeTaskComment({id: "c2", createdAt}), makeTaskComment({id: "c1", createdAt})],
      [
        makeTaskEvent({id: "z", sequence: 2, createdAt}),
        makeTaskEvent({id: "b", sequence: 1, createdAt}),
        makeTaskEvent({id: "a", sequence: 1, createdAt}),
      ],
    )
    expect(ids()).toEqual(["z", "b", "a", "c2", "c1"])
    isNewestFirst.value = false
    expect(ids()).toEqual(["c1", "c2", "a", "b", "z"])
  })

  it("resets filters for a new task and ignores late history from the previous one", async () => {
    let finish!: (events: TaskEvent[]) => void
    const history = new Promise<TaskEvent[]>((resolve) => {
      finish = resolve
    })
    const {editor, ids, isOnlyComments, isNewestFirst} = await setup([makeTaskComment()], history)
    isOnlyComments.value = true
    isNewestFirst.value = false
    await editor.open("task-2")
    await flushPromises()
    expect(isOnlyComments.value).toBe(false)
    expect(isNewestFirst.value).toBe(true)
    expect(ids()).toEqual(["next"])
    finish([makeTaskEvent()])
    await flushPromises()
    expect(ids()).toEqual(["next"])
  })

  it("keeps full comment content and attachments when a new comment arrives and removes only the selected comment", async () => {
    const content = "One\nTwo\nThree\nFour\nFive\nSix\n\n**Complete comment**\n\n![Receipt](daily://file/receipt.png)"
    const {thread, ids, days, removeComment, bridge} = await setup([makeTaskComment()])
    await thread.addComment(content)
    expect(bridge["comments:create"]).toHaveBeenCalledWith("task-1", content)
    expect(ids()).toEqual(["new", "comment-1"])
    expect(days.value[0].entries[0].comment?.content).toBe(content)
    await removeComment("new")
    expect(bridge["comments:delete"]).toHaveBeenCalledWith("new")
    expect(ids()).toEqual(["comment-1"])
  })

  it("labels adjacent days relative to the local date", async () => {
    const {today} = await setup([])
    expect(["2026-11-05", "2026-11-06", "2026-11-07", "2026-11-08", "2026-11-09"].map((day) => toActivityDateLabel(day, today.value))).toEqual([
      "Nov 5, 2026",
      "Yesterday",
      "Today",
      "Tomorrow",
      "Nov 9, 2026",
    ])
  })
})

import {defineComponent, h} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"

import {toasts} from "@/composables/useToasts"
import {useTaskCommentsStore} from "@/stores/task-comments"
import {useTaskEditorStore} from "@/stores/task-editor"
import {useTasksStore} from "@/stores/tasks"
import {useCommentWrite} from "@/ui/modules/RightPanel/{fragments}/CommentView/composables/useCommentWrite"
import {nestedTarget} from "@/ui/modules/RightPanel/nestedTarget"
import {flushPromises, mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"
import {makeTask as makeBaseTask} from "../../../helpers/taskFixtures"

import type {TaskComment} from "@daily/protocol"
import type {VueWrapper} from "@vue/test-utils"

vi.mock("@/composables/useToasts", () => ({toasts: {error: vi.fn()}}))

function makeTask(id: string) {
  return makeBaseTask({id, content: "Parent task", scheduled: null})
}

function makeComment(id: string, overrides: Partial<TaskComment> = {}): TaskComment {
  return {
    id,
    taskId: "task-1",
    branchId: "main",
    content: `comment ${id}`,
    kind: "manual",
    provider: null,
    createdAt: "2026-01-01T09:00:00.000Z",
    updatedAt: "2026-01-01T09:00:00.000Z",
    deletedAt: null,
    ...overrides,
  }
}

describe("useCommentWrite", () => {
  let activeWrappers: VueWrapper[] = []

  beforeEach(() => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
    vi.clearAllMocks()
    nestedTarget.value = null
  })

  afterEach(async () => {
    for (const wrapper of activeWrappers.splice(0)) wrapper.unmount()
    nestedTarget.value = null
    await vi.runOnlyPendingTimersAsync()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  async function setup(thread: TaskComment[] = [makeComment("c1")], options: {newTask?: boolean} = {}) {
    const updateComment = vi.fn(async (id: string, content: string) => ({
      comments: {upserted: [{...thread.find((comment) => comment.id === id)!, content, updatedAt: "2026-01-01T12:00:00.000Z"}]},
    }))
    const bridge = mockBridgeIPC({
      "tasks:get-one": vi.fn(async (id: string) => makeTask(id)),
      "tasks:create": vi.fn(async (request: Record<string, unknown>) => ({tasks: {upserted: [{...makeTask(String(request.id)), ...request}]}})),
      "comments:get-counts": vi.fn(async () => ({"task-1": thread.length})),
      "comments:get-by-task": vi.fn(async (taskId: string) => thread.filter((comment) => comment.taskId === taskId)),
      "comments:create": vi.fn(),
      "comments:update": updateComment,
      "comments:delete": vi.fn(),
    })

    const tasks = useTasksStore()
    tasks.tasks = [...new Set(thread.map((comment) => comment.taskId))].map(makeTask)
    const editor = useTaskEditorStore()
    const comments = useTaskCommentsStore()

    if (options.newTask) {
      editor.openNew({branchId: "main", milestoneId: null})
    } else {
      await editor.open("task-1")
      await comments.loadComments("task-1")
    }

    return {bridge, updateComment, editor, comments}
  }

  function mountWrite(id: TaskComment["id"]) {
    nestedTarget.value = {kind: "comment", id}
    let write!: ReturnType<typeof useCommentWrite>
    const wrapper = mount(
      defineComponent({
        setup() {
          write = useCommentWrite(id)
          return () => h("div")
        },
      }),
    )
    activeWrappers.push(wrapper)
    return {write, wrapper}
  }

  it("autosaves edits after 400ms and flushes immediately on back without touching tasks:update", async () => {
    const original = makeComment("c1", {kind: "mcp", provider: "claude"})
    const agent = makeComment("c2", {kind: "agent", provider: "daily_agent", createdAt: "2026-01-01T10:00:00.000Z"})
    const {bridge, comments} = await setup([original, agent])
    await comments.loadCommentCounts()

    const first = mountWrite("c1")
    expect(first.write.content.value).toBe("comment c1")
    first.write.onContentChange("# Edited\n\n**Latest** content")
    await vi.advanceTimersByTimeAsync(400)

    expect(comments.commentsOf("task-1")).toEqual([
      {...original, content: "# Edited\n\n**Latest** content", updatedAt: "2026-01-01T12:00:00.000Z"},
      agent,
    ])
    first.write.back()
    first.wrapper.unmount()
    expect(nestedTarget.value).toBeNull()

    const second = mountWrite("c2")
    second.write.onContentChange("Agent edited")
    second.write.back()
    second.wrapper.unmount()
    await flushPromises()

    expect(comments.commentsOf("task-1")[1]).toEqual({...agent, content: "Agent edited", updatedAt: "2026-01-01T12:00:00.000Z"})
    expect(comments.commentCountOf("task-1")).toBe(2)
    expect(bridge["tasks:update"]).not.toHaveBeenCalled()
  })

  it("flushes pending edits on unmount while keeping the parent task draft intact", async () => {
    const {editor, comments} = await setup()
    editor.patch({content: "Unsaved parent change"})
    const instance = mountWrite("c1")
    instance.write.onContentChange("Latest before returning")

    nestedTarget.value = null
    instance.wrapper.unmount()
    await flushPromises()

    expect(comments.commentsOf("task-1")[0].content).toBe("Latest before returning")
    expect(editor.draft?.content).toBe("Unsaved parent change")
    expect(editor.isOpen).toBe(true)
  })

  it("keeps a failed edit available and retries it on back without blocking navigation", async () => {
    const {updateComment, comments} = await setup()
    const save = updateComment.getMockImplementation()!
    updateComment.mockRejectedValueOnce(new Error("Offline"))
    vi.spyOn(console, "error").mockImplementation(() => {})

    const instance = mountWrite("c1")
    instance.write.onContentChange("Retried content")
    await vi.advanceTimersByTimeAsync(400)

    expect(instance.write.content.value).toBe("Retried content")
    expect(comments.commentsOf("task-1")[0].content).toBe("comment c1")
    expect(toasts.error).toHaveBeenCalledWith("Failed to edit the comment")

    let finish: (() => void) | undefined
    updateComment.mockImplementationOnce(
      (...args) =>
        new Promise((resolve) => {
          finish = () => resolve(save(...args))
        }),
    )
    instance.write.back()
    instance.wrapper.unmount()

    expect(nestedTarget.value).toBeNull()
    expect(comments.commentsOf("task-1")[0].content).toBe("comment c1")

    await flushPromises()
    finish?.()
    await flushPromises()
    expect(comments.commentsOf("task-1")[0].content).toBe("Retried content")
  })

  it("clears nestedTarget and discards an unsent edit when the comment is deleted elsewhere", async () => {
    const {updateComment, comments} = await setup()
    const instance = mountWrite("c1")
    instance.write.onContentChange("Must not return")

    comments.applyBroadcast({comments: {removed: ["c1"]}})
    await flushPromises()
    await vi.advanceTimersByTimeAsync(400)

    expect(nestedTarget.value).toBeNull()
    expect(comments.commentsOf("task-1")).toEqual([])
    expect(updateComment).not.toHaveBeenCalled()
  })

  it("does not resurrect a comment when an in-flight save resolves after external deletion", async () => {
    const {updateComment, comments} = await setup()
    const save = updateComment.getMockImplementation()!
    let finish!: () => void
    updateComment.mockImplementationOnce(
      (...args) =>
        new Promise((resolve) => {
          finish = () => resolve(save(...args))
        }),
    )

    const instance = mountWrite("c1")
    instance.write.onContentChange("In flight")
    await vi.advanceTimersByTimeAsync(400)

    comments.applyBroadcast({comments: {removed: ["c1"]}})
    await flushPromises()
    finish()
    await flushPromises()

    expect(comments.commentsOf("task-1")).toEqual([])
    expect(nestedTarget.value).toBeNull()
  })

  it("serializes the last edit after an earlier save even when the same comment is reopened", async () => {
    const {updateComment, comments} = await setup()
    const save = updateComment.getMockImplementation()!
    let finish!: () => void
    updateComment.mockImplementationOnce(
      (...args) =>
        new Promise((resolve) => {
          finish = () => resolve(save(...args))
        }),
    )

    const first = mountWrite("c1")
    first.write.onContentChange("Earlier save")
    await vi.advanceTimersByTimeAsync(400)
    first.write.back()
    first.wrapper.unmount()

    const second = mountWrite("c1")
    second.write.onContentChange("Last edit")
    await vi.advanceTimersByTimeAsync(400)
    finish()
    await flushPromises()

    expect(comments.commentsOf("task-1")[0].content).toBe("Last edit")
    expect(second.write.content.value).toBe("Last edit")
  })

  it("clears nestedTarget when storage reports the comment no longer exists on update", async () => {
    const {updateComment, comments} = await setup()
    updateComment.mockResolvedValueOnce({} as never)

    const instance = mountWrite("c1")
    instance.write.onContentChange("Deleted in storage")
    await vi.advanceTimersByTimeAsync(400)
    await flushPromises()

    expect(comments.commentsOf("task-1")).toEqual([])
    expect(nestedTarget.value).toBeNull()
  })

  it("retries only the latest edit when an older failed save finishes after a newer edit was queued", async () => {
    const {updateComment, comments} = await setup()
    let fail!: (err: Error) => void
    updateComment.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          fail = reject
        }),
    )
    vi.spyOn(console, "error").mockImplementation(() => {})

    const instance = mountWrite("c1")
    instance.write.onContentChange("Older edit")
    await vi.advanceTimersByTimeAsync(400)
    instance.write.onContentChange("Latest edit")
    await vi.advanceTimersByTimeAsync(400)
    fail(new Error("Offline"))
    await flushPromises()

    instance.write.back()
    instance.wrapper.unmount()
    await flushPromises()

    expect(comments.commentsOf("task-1")[0].content).toBe("Latest edit")
  })

  it("updates a pending comment synchronously so an immediate parent commit persists the latest text", async () => {
    const {bridge, editor} = await setup([], {newTask: true})
    editor.patch({content: "New parent"})
    editor.addPendingComment("Initial pending comment")
    const pendingId = editor.pendingComments[0].id
    const written: TaskComment[] = []
    bridge["comments:create"] = vi.fn(async (taskId: string, content: string) => {
      const comment = makeComment("persisted", {taskId, content})
      written.push(comment)
      return {comments: {upserted: [comment]}}
    })

    const instance = mountWrite(pendingId)
    instance.write.onContentChange("Latest pending content")

    expect(editor.pendingComments.map((comment) => comment.content)).toEqual(["Latest pending content"])
    await editor.commit()
    await flushPromises()

    expect(written.map((comment) => comment.content)).toEqual(["Latest pending content"])
    expect(written[0].taskId).not.toBe("__draft__")
  })

  it("keeps a newly opened comment active when an older comment deletion finishes", async () => {
    const {bridge, comments} = await setup([makeComment("c1"), makeComment("c2")])
    let finish!: () => void
    bridge["comments:delete"] = vi.fn(
      (id: string) =>
        new Promise((resolve) => {
          finish = () => resolve({comments: {removed: [id]}})
        }),
    )

    const first = mountWrite("c1")
    const deleting = first.write.remove()
    await flushPromises()
    first.write.back()
    first.wrapper.unmount()

    const second = mountWrite("c2")
    finish()
    await deleting
    await flushPromises()

    expect(comments.commentsOf("task-1").map((comment) => comment.id)).toEqual(["c2"])
    expect(nestedTarget.value).toEqual({kind: "comment", id: "c2"})
    expect(second.write.content.value).toBe("comment c2")
  })

  it.each(["switching tasks", "closing the panel"])("flushes the last edit to the original task when %s", async (leaving) => {
    const other = makeComment("c2", {taskId: "task-2"})
    const {updateComment, editor, comments} = await setup([makeComment("c1"), other])
    const save = updateComment.getMockImplementation()!
    let finish!: () => void
    updateComment.mockImplementationOnce(
      (...args) =>
        new Promise((resolve) => {
          finish = () => resolve(save(...args))
        }),
    )

    const first = mountWrite("c1")
    first.write.onContentChange("First version")
    await vi.advanceTimersByTimeAsync(400)
    first.write.onContentChange("Final original edit")

    if (leaving === "closing the panel") editor.clear()
    first.wrapper.unmount()
    await editor.open("task-2")
    await comments.loadComments("task-2")
    await flushPromises()

    const second = mountWrite("c2")
    second.write.onContentChange("Other task edit")
    await vi.advanceTimersByTimeAsync(400)
    finish()
    await flushPromises()

    expect(comments.commentsOf("task-1")[0].content).toBe("Final original edit")
    expect(comments.commentsOf("task-2")[0].content).toBe("Other task edit")
    expect(second.write.content.value).toBe("Other task edit")
  })

  it("keeps the local buffer through incoming edits and reads the newer version after reopening", async () => {
    const {comments} = await setup()
    const first = mountWrite("c1")
    first.write.onContentChange("Local text")

    comments.applyBroadcast({comments: {upserted: [makeComment("c1", {content: "Incoming text"})]}})
    await flushPromises()
    expect(first.write.content.value).toBe("Local text")

    first.write.back()
    first.wrapper.unmount()
    await flushPromises()

    comments.applyBroadcast({comments: {upserted: [makeComment("c1", {content: "Newer remote text"})]}})
    const second = mountWrite("c1")

    expect(second.write.content.value).toBe("Newer remote text")
  })

  it("keeps the last nonempty version when cleared to whitespace", async () => {
    const {comments} = await setup()
    const instance = mountWrite("c1")
    instance.write.onContentChange("Last nonempty version")
    instance.write.onContentChange("  \n  ")
    instance.write.back()
    instance.wrapper.unmount()
    await flushPromises()

    expect(comments.commentsOf("task-1")[0].content).toBe("Last nonempty version")
  })

  it.each(["before deletion", "during deletion", "before returning during deletion"])(
    "saves the latest nonempty edit %s when deletion fails and back returns immediately",
    async (edited) => {
      const {bridge, comments} = await setup()
      let fail!: (err: Error) => void
      bridge["comments:delete"] = vi.fn(
        () =>
          new Promise((_, reject) => {
            fail = reject
          }),
      )
      vi.spyOn(console, "error").mockImplementation(() => {})

      const instance = mountWrite("c1")
      instance.write.onContentChange("Latest surviving content")
      const deleting = instance.write.remove()
      await flushPromises()

      if (edited !== "before deletion") {
        instance.write.onContentChange("Newer surviving content")
        instance.write.onContentChange("  \n  ")
      }
      if (edited === "before returning during deletion") {
        instance.write.back()
        instance.wrapper.unmount()
        expect(nestedTarget.value).toBeNull()
      }

      fail(new Error("Offline"))
      await deleting
      await flushPromises()
      expect(toasts.error).toHaveBeenCalledWith("Failed to delete the comment")

      if (edited !== "before returning during deletion") {
        instance.write.back()
        instance.wrapper.unmount()
      }
      await flushPromises()

      const expected = edited === "before deletion" ? "Latest surviving content" : "Newer surviving content"
      expect(comments.commentsOf("task-1")[0].content).toBe(expected)
      const reopened = mountWrite("c1")
      expect(reopened.write.content.value).toBe(expected)
    },
  )

  it.each(["saved", "in flight", "returned to parent", "returned before autosave", "waiting for autosave", "panel reopened"])(
    "keeps the newer edit %s after reopening when an older deletion fails",
    async (newerEdit) => {
      const {bridge, updateComment, comments, editor} = await setup()
      let failDelete!: (err: Error) => void
      bridge["comments:delete"] = vi.fn(
        () =>
          new Promise((_, reject) => {
            failDelete = reject
          }),
      )
      vi.spyOn(console, "error").mockImplementation(() => {})

      const first = mountWrite("c1")
      first.write.onContentChange("Older surviving edit")
      const deleting = first.write.remove()
      await flushPromises()
      first.write.back()
      first.wrapper.unmount()

      if (newerEdit === "panel reopened") {
        editor.clear()
        await flushPromises()
        await editor.open("task-1")
        await comments.loadComments("task-1")
        await flushPromises()
      }

      const second = mountWrite("c1")
      let finishSave: (() => void) | undefined
      if (newerEdit === "in flight") {
        const save = updateComment.getMockImplementation()!
        updateComment.mockImplementationOnce(
          (...args) =>
            new Promise((resolve) => {
              finishSave = () => resolve(save(...args))
            }),
        )
      }

      second.write.onContentChange("Newer surviving edit")
      const beforeAutosave = newerEdit === "returned before autosave" || newerEdit === "waiting for autosave"
      const returned = newerEdit === "returned to parent" || newerEdit === "returned before autosave"
      if (!beforeAutosave) await vi.advanceTimersByTimeAsync(400)
      if (!beforeAutosave && newerEdit !== "in flight") expect(comments.commentsOf("task-1")[0].content).toBe("Newer surviving edit")
      if (returned) {
        second.write.back()
        second.wrapper.unmount()
      }

      failDelete(new Error("Offline"))
      await deleting
      await flushPromises()

      if (newerEdit === "waiting for autosave") {
        expect(comments.commentsOf("task-1")[0].content).toBe("comment c1")
        await vi.advanceTimersByTimeAsync(400)
      }
      finishSave?.()
      await flushPromises()

      expect(comments.commentsOf("task-1")[0].content).toBe("Newer surviving edit")
      if (!returned) {
        second.write.back()
        second.wrapper.unmount()
      }
      const reopened = mountWrite("c1")
      expect(reopened.write.content.value).toBe("Newer surviving edit")
    },
  )

  it("retains a failed in-flight save when deletion also fails", async () => {
    const {bridge, updateComment, comments} = await setup()
    let failSave!: (err: Error) => void
    updateComment.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          failSave = reject
        }),
    )
    bridge["comments:delete"] = vi.fn().mockRejectedValueOnce(new Error("Offline"))
    vi.spyOn(console, "error").mockImplementation(() => {})

    const instance = mountWrite("c1")
    instance.write.onContentChange("Failed in-flight content")
    await vi.advanceTimersByTimeAsync(400)

    const deleting = instance.write.remove()
    await flushPromises()
    failSave(new Error("Offline"))
    await deleting
    await flushPromises()

    instance.write.back()
    instance.wrapper.unmount()
    await flushPromises()

    expect(comments.commentsOf("task-1")[0].content).toBe("Failed in-flight content")
  })

  it("discards unsent changes when deletion succeeds and clears nestedTarget", async () => {
    const {bridge, updateComment, comments} = await setup()
    bridge["comments:delete"] = vi.fn(async (id: string) => ({comments: {removed: [id]}}))

    const instance = mountWrite("c1")
    instance.write.onContentChange("Discard on deletion")
    await instance.write.remove()
    await flushPromises()
    await vi.advanceTimersByTimeAsync(400)

    expect(comments.commentsOf("task-1")).toEqual([])
    expect(nestedTarget.value).toBeNull()
    expect(updateComment).not.toHaveBeenCalled()
  })

  it("clears nestedTarget immediately on mount when the comment disappeared before mounting", async () => {
    const {comments} = await setup()
    comments.applyBroadcast({comments: {removed: ["c1"]}})

    mountWrite("c1")

    expect(comments.commentsOf("task-1")).toEqual([])
    expect(nestedTarget.value).toBeNull()
  })
})

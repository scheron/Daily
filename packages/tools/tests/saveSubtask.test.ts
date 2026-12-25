import {describe, expect, it} from "vitest"

import {ToolError} from "../src/errors/ToolError"
import {ToolErrorCode} from "../src/errors/ToolErrorCode"
import {saveSubtaskTool} from "../src/write/saveSubtask"
import {saveTaskTool} from "../src/write/saveTask"
import {makeRealWorkspace} from "./helpers/realWorkspace"

import type {SubtaskView} from "../src/views"

async function expectToolError(promise: Promise<unknown>, code: ToolErrorCode, messageMatch?: RegExp): Promise<void> {
  const error = await promise.then(
    () => null,
    (caught: unknown) => caught,
  )
  expect(error).toBeInstanceOf(ToolError)
  expect((error as ToolError).code).toBe(code)
  if (messageMatch) expect((error as ToolError).message).toMatch(messageMatch)
}

describe("save_subtask", () => {
  it("creates a done subtask in one write", async () => {
    const {ctx, changesets} = makeRealWorkspace()
    const {task} = (await saveTaskTool.run({content: "Parent"}, ctx)) as {task: {id: string}}
    const taskId = task.id
    changesets.length = 0

    const result = (await saveSubtaskTool.run({taskId, content: "Step", done: true}, ctx)) as {subtask: SubtaskView}

    expect(result.subtask.done).toBe(true)
    expect(changesets).toHaveLength(1)
    expect(changesets[0].subtasks?.upserted?.[0]).toMatchObject({content: "Step", done: true})
  })

  it("updates an existing subtask in single-item mode", async () => {
    const {ctx, changesets} = makeRealWorkspace()
    const {task} = (await saveTaskTool.run({content: "Parent"}, ctx)) as {task: {id: string}}
    const {subtask: created} = (await saveSubtaskTool.run({taskId: task.id, content: "Initial"}, ctx)) as {subtask: SubtaskView}
    changesets.length = 0

    const result = (await saveSubtaskTool.run({id: created.id, content: "Updated", done: true}, ctx)) as {subtask: SubtaskView}

    expect(result.subtask).toMatchObject({id: created.id, content: "Updated", done: true})
    expect(changesets).toHaveLength(1)
  })

  it("creates a batch of subtasks in input order within a single changeset", async () => {
    const {workStorage, ctx, changesets} = makeRealWorkspace()
    const {task} = (await saveTaskTool.run({content: "Parent"}, ctx)) as {task: {id: string}}
    changesets.length = 0

    const result = (await saveSubtaskTool.run(
      {
        subtasks: [
          {taskId: task.id, content: "First"},
          {taskId: task.id, content: "Second"},
          {taskId: task.id, content: "Third"},
        ],
      },
      ctx,
    )) as {subtasks: SubtaskView[]}

    expect(result.subtasks.map((s) => s.content)).toEqual(["First", "Second", "Third"])
    expect(result.subtasks.every((s) => s.done === false)).toBe(true)
    expect(changesets).toHaveLength(1)

    const stored = await workStorage.getSubtasksOfTask(task.id)
    expect(stored.map((s) => s.content)).toEqual(["First", "Second", "Third"])
  })

  it("applies mixed creates (including done: true) and updates atomically in input order", async () => {
    const {workStorage, ctx, changesets} = makeRealWorkspace()
    const {task} = (await saveTaskTool.run({content: "Parent"}, ctx)) as {task: {id: string}}
    const {subtask: existing} = (await saveSubtaskTool.run({taskId: task.id, content: "Existing"}, ctx)) as {subtask: SubtaskView}
    changesets.length = 0

    const result = (await saveSubtaskTool.run(
      {
        subtasks: [
          {taskId: task.id, content: "New done", done: true},
          {id: existing.id, content: "Existing updated", done: true},
          {taskId: task.id, content: "New open"},
        ],
      },
      ctx,
    )) as {subtasks: SubtaskView[]}

    expect(result.subtasks).toHaveLength(3)
    expect(result.subtasks[0]).toMatchObject({content: "New done", done: true})
    expect(result.subtasks[1]).toMatchObject({id: existing.id, content: "Existing updated", done: true})
    expect(result.subtasks[2]).toMatchObject({content: "New open", done: false})
    expect(changesets).toHaveLength(1)

    const stored = await workStorage.getSubtasksOfTask(task.id)
    expect(stored.map((s) => ({content: s.content, done: s.done}))).toEqual([
      {content: "Existing updated", done: true},
      {content: "New done", done: true},
      {content: "New open", done: false},
    ])
  })

  it("applies a batch across multiple tasks in a single changeset", async () => {
    const {workStorage, ctx, changesets} = makeRealWorkspace()
    const {task: taskA} = (await saveTaskTool.run({content: "Task A"}, ctx)) as {task: {id: string}}
    const {task: taskB} = (await saveTaskTool.run({content: "Task B"}, ctx)) as {task: {id: string}}
    changesets.length = 0

    const result = (await saveSubtaskTool.run(
      {
        subtasks: [
          {taskId: taskA.id, content: "A1"},
          {taskId: taskB.id, content: "B1", done: true},
          {taskId: taskA.id, content: "A2"},
        ],
      },
      ctx,
    )) as {subtasks: SubtaskView[]}

    expect(result.subtasks.map((s) => s.content)).toEqual(["A1", "B1", "A2"])
    expect(changesets).toHaveLength(1)
    expect((await workStorage.getSubtasksOfTask(taskA.id)).map((s) => s.content)).toEqual(["A1", "A2"])
    expect((await workStorage.getSubtasksOfTask(taskB.id)).map((s) => ({content: s.content, done: s.done}))).toEqual([
      {content: "B1", done: true},
    ])
  })

  it("returns an empty subtasks array without emitting a changeset for an empty batch", async () => {
    const {ctx, changesets} = makeRealWorkspace()

    const result = (await saveSubtaskTool.run({subtasks: []}, ctx)) as {subtasks: SubtaskView[]}

    expect(result).toEqual({subtasks: []})
    expect(changesets).toHaveLength(0)
  })

  it("rolls back earlier items when a later item fails validation", async () => {
    const {workStorage, ctx, changesets} = makeRealWorkspace()
    const {task} = (await saveTaskTool.run({content: "Parent"}, ctx)) as {task: {id: string}}
    const {subtask: existing} = (await saveSubtaskTool.run({taskId: task.id, content: "Keep me"}, ctx)) as {subtask: SubtaskView}
    changesets.length = 0

    await expectToolError(
      saveSubtaskTool.run(
        {
          subtasks: [
            {taskId: task.id, content: "Should roll back"},
            {id: existing.id, content: "Should also roll back", done: true},
            {taskId: task.id, content: "   "},
          ],
        },
        ctx,
      ),
      ToolErrorCode.INVALID_INPUT,
      /content/i,
    )

    expect(changesets).toHaveLength(0)
    const stored = await workStorage.getSubtasksOfTask(task.id)
    expect(stored.map((s) => ({id: s.id, content: s.content, done: s.done}))).toEqual([{id: existing.id, content: "Keep me", done: false}])
  })

  it("rolls back earlier items when a later item references a missing task", async () => {
    const {workStorage, ctx, changesets} = makeRealWorkspace()
    const {task} = (await saveTaskTool.run({content: "Parent"}, ctx)) as {task: {id: string}}
    changesets.length = 0

    await expectToolError(
      saveSubtaskTool.run(
        {
          subtasks: [
            {taskId: task.id, content: "Should roll back"},
            {taskId: "no-such-task", content: "Missing parent"},
          ],
        },
        ctx,
      ),
      ToolErrorCode.NOT_FOUND,
    )

    expect(changesets).toHaveLength(0)
    expect(await workStorage.getSubtasksOfTask(task.id)).toEqual([])
  })

  it("rolls back earlier items when a later item references a missing subtask", async () => {
    const {workStorage, ctx, changesets} = makeRealWorkspace()
    const {task} = (await saveTaskTool.run({content: "Parent"}, ctx)) as {task: {id: string}}
    changesets.length = 0

    await expectToolError(
      saveSubtaskTool.run(
        {
          subtasks: [
            {taskId: task.id, content: "Should roll back"},
            {id: "no-such-subtask", done: true},
          ],
        },
        ctx,
      ),
      ToolErrorCode.NOT_FOUND,
    )

    expect(changesets).toHaveLength(0)
    expect(await workStorage.getSubtasksOfTask(task.id)).toEqual([])
  })

  it("rejects combining subtasks with any top-level subtask field", async () => {
    const {ctx, changesets} = makeRealWorkspace()

    await expectToolError(saveSubtaskTool.run({id: "sub-1", subtasks: []}, ctx), ToolErrorCode.INVALID_INPUT, /cannot be combined/)
    await expectToolError(saveSubtaskTool.run({taskId: "task-1", subtasks: []}, ctx), ToolErrorCode.INVALID_INPUT, /cannot be combined/)
    await expectToolError(saveSubtaskTool.run({content: "Text", subtasks: []}, ctx), ToolErrorCode.INVALID_INPUT, /cannot be combined/)
    await expectToolError(saveSubtaskTool.run({done: true, subtasks: []}, ctx), ToolErrorCode.INVALID_INPUT, /cannot be combined/)
    expect(changesets).toHaveLength(0)
  })

  it("rejects a non-array subtasks value", async () => {
    const {ctx, changesets} = makeRealWorkspace()

    await expectToolError(saveSubtaskTool.run({subtasks: "not-an-array"}, ctx), ToolErrorCode.INVALID_INPUT, /must be an array/)
    await expectToolError(saveSubtaskTool.run({subtasks: null}, ctx), ToolErrorCode.INVALID_INPUT, /must be an array/)
    expect(changesets).toHaveLength(0)
  })

  it("rejects a non-object item in subtasks without writing anything", async () => {
    const {workStorage, ctx, changesets} = makeRealWorkspace()
    const {task} = (await saveTaskTool.run({content: "Parent"}, ctx)) as {task: {id: string}}
    changesets.length = 0

    await expectToolError(
      saveSubtaskTool.run({subtasks: [{taskId: task.id, content: "Valid"}, "not-an-object"]}, ctx),
      ToolErrorCode.INVALID_INPUT,
      /subtasks\[1\]/,
    )

    expect(changesets).toHaveLength(0)
    expect(await workStorage.getSubtasksOfTask(task.id)).toEqual([])
  })

  it("accepts a batch of 50 items and rejects 51 items", async () => {
    const {workStorage, ctx, changesets} = makeRealWorkspace()
    const {task} = (await saveTaskTool.run({content: "Parent"}, ctx)) as {task: {id: string}}
    changesets.length = 0

    const tooMany = Array.from({length: 51}, (_, index) => ({taskId: task.id, content: `Item ${index + 1}`}))
    await expectToolError(saveSubtaskTool.run({subtasks: tooMany}, ctx), ToolErrorCode.INVALID_INPUT, /more than 50/)
    expect(changesets).toHaveLength(0)
    expect(await workStorage.getSubtasksOfTask(task.id)).toEqual([])

    const exactLimit = Array.from({length: 50}, (_, index) => ({taskId: task.id, content: `Item ${index + 1}`}))
    const result = (await saveSubtaskTool.run({subtasks: exactLimit}, ctx)) as {subtasks: SubtaskView[]}
    expect(result.subtasks).toHaveLength(50)
    expect(changesets).toHaveLength(1)
  })
})

import {isArray, isObject} from "@daily/std"

import {ToolError} from "../errors/ToolError"
import {ToolErrorCode} from "../errors/ToolErrorCode"
import {readBoolean, readString, requireString} from "../input"
import {subtaskView} from "../views"

import type {Subtask} from "@daily/protocol"
import type {Tool, ToolContext, ToolPropertySchema} from "../types"

const MAX_BATCH_SIZE = 50

const SUBTASK_ITEM_PROPERTIES: Record<string, ToolPropertySchema> = {
  id: {type: "string", description: "The subtask id, to change it. Omitted to add a new one."},
  taskId: {type: "string", description: "The task the subtask belongs to. Required when adding a new one; ignored when changing."},
  content: {type: "string", description: "The subtask's text, as Markdown. Required when adding; optional when changing."},
  done: {type: "boolean", description: "True to check the subtask off, false to uncheck it."},
}

export const saveSubtaskTool: Tool = {
  name: "save_subtask",
  description:
    "Adds a subtask to a task when no id is given, or changes the one named: its text, or whether it is checked off. Check subtasks off as you complete them during execution. A new subtask goes last and starts unchecked. Subtasks cannot be reordered from here. Use subtasks alone for an atomic batch of up to 50 changes.",
  mode: "write",
  inputSchema: {
    type: "object",
    properties: {
      ...SUBTASK_ITEM_PROPERTIES,
      subtasks: {
        type: "array",
        description: "Applies up to 50 subtask changes in one call — all succeed or none do. Cannot be combined with any top-level subtask field.",
        items: {
          type: "object",
          description: "One subtask change, in the same shape as a single call.",
          properties: SUBTASK_ITEM_PROPERTIES,
          additionalProperties: false,
        },
      },
    },
    additionalProperties: false,
  },
  async run(input, ctx) {
    if (input.subtasks !== undefined) {
      if (hasTopLevelSubtaskField(input)) {
        throw new ToolError(ToolErrorCode.INVALID_INPUT, '"subtasks" cannot be combined with any top-level subtask field.')
      }

      const items = readSubtaskBatch(input.subtasks)
      if (items.length === 0) return {subtasks: []}

      const subtasks = await ctx.workStorage.batch(async () => {
        const collected: Subtask[] = []
        for (const item of items) collected.push(await applyOneSubtask(ctx, item))
        return collected
      })

      return {subtasks: subtasks.map(subtaskView)}
    }

    const subtask = await applyOneSubtask(ctx, input)

    return {subtask: subtaskView(subtask)}
  },
}

function hasTopLevelSubtaskField(input: Record<string, unknown>): boolean {
  return Object.keys(SUBTASK_ITEM_PROPERTIES).some((field) => input[field] !== undefined)
}

function readSubtaskBatch(value: unknown): Record<string, unknown>[] {
  if (!isArray(value)) throw new ToolError(ToolErrorCode.INVALID_INPUT, '"subtasks" must be an array.')
  if (value.length > MAX_BATCH_SIZE) {
    throw new ToolError(ToolErrorCode.INVALID_INPUT, `"subtasks" cannot hold more than ${MAX_BATCH_SIZE} items.`)
  }

  return value.map((item, index) => {
    if (!isObject<Record<string, unknown>>(item)) throw new ToolError(ToolErrorCode.INVALID_INPUT, `"subtasks[${index}]" must be an object.`)

    return item
  })
}

async function applyOneSubtask(ctx: ToolContext, input: Record<string, unknown>): Promise<Subtask> {
  const id = readString(input, "id")
  const content = readString(input, "content")
  const done = readBoolean(input, "done")
  if (content !== undefined && !content.trim()) throw new ToolError(ToolErrorCode.INVALID_INPUT, '"content" cannot be blank.')

  return id === undefined
    ? ctx.workStorage.batch(() => createSubtask(ctx, requireString(input, "taskId"), requireContent(content), done))
    : updateSubtask(ctx, id, content, done)
}

function requireContent(content: string | undefined): string {
  if (content === undefined) throw new ToolError(ToolErrorCode.INVALID_INPUT, '"content" is required to add a subtask.')
  return content
}

async function createSubtask(ctx: ToolContext, taskId: string, content: string, done: boolean | undefined): Promise<Subtask> {
  const changeset = await ctx.workStorage.createSubtask(taskId, content)
  const created = changeset.subtasks?.upserted?.[0]
  if (!created) throw new ToolError(ToolErrorCode.NOT_FOUND, `No task "${taskId}" that can take a subtask.`)
  if (!done) return created

  return updateSubtask(ctx, created.id, undefined, done)
}

async function updateSubtask(ctx: ToolContext, id: Subtask["id"], content: string | undefined, done: boolean | undefined): Promise<Subtask> {
  const changeset = await ctx.workStorage.updateSubtask(id, {content, done})
  const updated = changeset.subtasks?.upserted?.[0]
  if (!updated) throw new ToolError(ToolErrorCode.NOT_FOUND, `No subtask "${id}".`)

  return updated
}

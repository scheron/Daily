import {ref} from "vue"

import type {Subtask, TaskComment} from "@daily/protocol"

type NestedTarget = {kind: "subtask"; id: Subtask["id"]} | {kind: "subtask-draft"} | {kind: "comment"; id: TaskComment["id"]} | {kind: "activity"}

export const nestedTarget = ref<NestedTarget | null>(null)

import type {IconName} from "@/types/icons"
import type {Task, TaskStatus} from "@daily/protocol"

export type TaskChipData = {
  id: Task["id"]
  hash: string
  status: TaskStatus
  icon: IconName
  label: string
}

export type TaskChipResolver = (taskId: Task["id"]) => TaskChipData | null

import {ASSISTANT_TASK_ID_REGEX} from "@shared/constants/regex"

export function isAssistantTaskId(value: unknown): value is string {
  return typeof value === "string" && ASSISTANT_TASK_ID_REGEX.test(value)
}

const assistantTaskId = "DT-[A-Za-z0-9]{21}"
const identifierCharacter = "[\\p{L}\\p{N}\\p{M}_-]"

export const ASSISTANT_TASK_ID_REGEX = new RegExp(`^${assistantTaskId}$`)
export const STANDALONE_ASSISTANT_TASK_ID_REGEX = new RegExp(`(?<!${identifierCharacter})${assistantTaskId}(?!${identifierCharacter})`, "gu")

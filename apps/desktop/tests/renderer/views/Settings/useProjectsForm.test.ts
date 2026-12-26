import {createPinia, setActivePinia} from "pinia"
import {beforeEach, describe, expect, it, vi} from "vitest"

import {NO_PROJECT_ID} from "@daily/protocol"

import {useBranchesStore} from "@/stores/branches"
import {useProjectsForm} from "@/ui/views/Settings/{fragments}/ProjectsSettings/{fragments}/ProjectsForm/composables/useProjectsForm"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"

import type {Branch} from "@daily/protocol"

function makeProject(overrides: Partial<Branch> = {}): Branch {
  return {
    id: "work",
    name: "Work",
    description: "",
    emoji: "💼",
    createdAt: "2026-11-06T00:00:00.000Z",
    updatedAt: "2026-11-06T00:00:00.000Z",
    deletedAt: null,
    ...overrides,
  }
}

describe("useProjectsForm", () => {
  let bridge: ReturnType<typeof mockBridgeIPC>
  let workProject: Branch
  let noProject: Branch

  beforeEach(() => {
    workProject = makeProject()
    noProject = makeProject({id: NO_PROJECT_ID, name: "Main", emoji: "🚀"})
    bridge = mockBridgeIPC({
      "branches:create": vi.fn(async (draft: Partial<Branch>) => makeProject({...draft, id: "created"})),
      "branches:update": vi.fn(async (id: string, updates: Partial<Branch>) => makeProject({id, ...updates})),
      "branches:delete": vi.fn().mockResolvedValue(true),
    })
    setActivePinia(createPinia())
    useBranchesStore().branches = [noProject, workProject]
  })

  it("opens and cancels the create editor without persisting and resets stale draft values", () => {
    const form = useProjectsForm()

    form.startCreate()
    expect(form.editor.value).toEqual({type: "create"})
    expect(form.isCreating.value).toBe(true)
    expect(form.editingId.value).toBeNull()

    form.newProjectName.value = "Draft"
    form.newProjectEmoji.value = "🚀"
    form.cancelCreate()

    expect(form.editor.value).toBeNull()
    expect(form.isCreating.value).toBe(false)
    expect(form.newProjectName.value).toBe("")
    expect(form.newProjectEmoji.value).toBeNull()
    expect(bridge["branches:create"]).not.toHaveBeenCalled()

    form.startCreate()
    expect(form.newProjectName.value).toBe("")
    expect(form.newProjectEmoji.value).toBeNull()
  })

  it("opens and cancels the edit editor without persisting and switches cleanly between modes", () => {
    const form = useProjectsForm()

    form.startEdit(workProject)
    expect(form.editor.value).toEqual({type: "edit", id: "work"})
    expect(form.isCreating.value).toBe(false)
    expect(form.editingId.value).toBe("work")
    expect(form.editingName.value).toBe("Work")
    expect(form.editingEmoji.value).toBe("💼")

    form.editingEmoji.value = "🚀"
    form.cancelEdit()

    expect(form.editor.value).toBeNull()
    expect(form.editingId.value).toBeNull()
    expect(form.editingName.value).toBe("")
    expect(form.editingEmoji.value).toBeNull()
    expect(bridge["branches:update"]).not.toHaveBeenCalled()

    form.startEdit(workProject)
    form.startCreate()
    expect(form.isCreating.value).toBe(true)
    expect(form.editingId.value).toBeNull()
    expect(form.editingName.value).toBe("")
  })

  it("saves a trimmed name and optional compound emoji on create, then resets the editor", async () => {
    const form = useProjectsForm()

    form.startCreate()
    form.newProjectName.value = "   "
    await form.createProject()
    expect(bridge["branches:create"]).not.toHaveBeenCalled()
    expect(form.isCreating.value).toBe(true)

    form.newProjectName.value = "Team"
    await form.createProject()

    expect(bridge["branches:create"]).toHaveBeenCalledExactlyOnceWith({name: "Team", description: "", emoji: null})
    expect(form.editor.value).toBeNull()
    expect(form.newProjectName.value).toBe("")
    expect(bridge["toast:publish"]).toHaveBeenCalledWith({type: "success", message: "Project created"})

    bridge["branches:create"].mockClear()
    form.startCreate()
    form.newProjectName.value = "  Team  "
    form.newProjectEmoji.value = "👩🏽‍💻"
    expect(bridge["branches:create"]).not.toHaveBeenCalled()

    await form.createProject()
    expect(bridge["branches:create"]).toHaveBeenCalledExactlyOnceWith({name: "Team", description: "", emoji: "👩🏽‍💻"})
    expect(form.editor.value).toBeNull()
  })

  it("edits name and emoji atomically, supports emoji-only edits, flag emojis, and restoring the default icon", async () => {
    const form = useProjectsForm()

    form.startEdit(workProject)
    form.editingName.value = "Studio"
    await form.renameProject("work")

    expect(bridge["branches:update"]).toHaveBeenCalledExactlyOnceWith("work", {name: "Studio", emoji: "💼"})
    expect(form.editor.value).toBeNull()
    expect(bridge["toast:publish"]).toHaveBeenCalledWith({type: "success", message: "Project updated"})

    bridge["branches:update"].mockClear()
    form.startEdit(workProject)
    form.editingName.value = "Studio"
    form.editingEmoji.value = "🚀"
    await form.renameProject("work")
    expect(bridge["branches:update"]).toHaveBeenCalledExactlyOnceWith("work", {name: "Studio", emoji: "🚀"})

    bridge["branches:update"].mockClear()
    form.startEdit(workProject)
    form.editingEmoji.value = null
    await form.renameProject("work")
    expect(bridge["branches:update"]).toHaveBeenCalledExactlyOnceWith("work", {name: "Work", emoji: null})

    bridge["branches:update"].mockClear()
    form.startEdit(workProject)
    form.editingEmoji.value = "🦄"
    expect(bridge["branches:update"]).not.toHaveBeenCalled()
    await form.renameProject("work")
    expect(bridge["branches:update"]).toHaveBeenCalledExactlyOnceWith("work", {name: "Work", emoji: "🦄"})

    bridge["branches:update"].mockClear()
    form.startEdit(workProject)
    form.editingEmoji.value = "🇷🇺"
    await form.renameProject("work")
    expect(bridge["branches:update"]).toHaveBeenCalledExactlyOnceWith("work", {name: "Work", emoji: "🇷🇺"})
  })

  it("blocks editing, renaming, and deleting NO_PROJECT_ID", async () => {
    const form = useProjectsForm()

    form.startEdit(noProject)
    expect(form.editor.value).toBeNull()

    form.editingName.value = "Renamed"
    await form.renameProject(NO_PROJECT_ID)
    expect(bridge["branches:update"]).not.toHaveBeenCalled()
    expect(bridge["toast:publish"]).toHaveBeenCalledWith({type: "error", message: "No project cannot be renamed"})

    await form.deleteProject(noProject)
    expect(bridge["branches:delete"]).not.toHaveBeenCalled()
    expect(bridge["toast:publish"]).toHaveBeenCalledWith({type: "error", message: "No project cannot be deleted"})
  })

  it("surfaces errors and preserves drafts when create, rename, or delete fails", async () => {
    bridge["branches:create"].mockResolvedValueOnce(null)
    bridge["branches:update"].mockResolvedValueOnce(null)
    bridge["branches:delete"].mockResolvedValueOnce(false)
    const form = useProjectsForm()

    form.startCreate()
    form.newProjectName.value = "Team"
    await form.createProject()
    expect(form.isCreating.value).toBe(true)
    expect(bridge["toast:publish"]).toHaveBeenCalledWith({type: "error", message: "Failed to create project"})

    form.startEdit(workProject)
    form.editingName.value = "Studio"
    await form.renameProject("work")
    expect(form.editingId.value).toBe("work")
    expect(bridge["toast:publish"]).toHaveBeenCalledWith({type: "error", message: "Failed to update project"})

    await form.deleteProject(workProject)
    expect(bridge["toast:publish"]).toHaveBeenCalledWith({type: "error", message: "Failed to delete project"})

    bridge["toast:publish"].mockClear()
    await form.deleteProject(workProject)
    expect(bridge["branches:delete"]).toHaveBeenCalledWith("work")
    expect(bridge["toast:publish"]).toHaveBeenCalledWith({type: "success", message: "Project deleted"})
  })
})

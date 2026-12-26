import {computed, ref} from "vue"

import {NO_PROJECT_ID} from "@daily/protocol"

import {toasts} from "@/composables/useToasts"
import {useBranchesStore} from "@/stores/branches"

import type {Branch} from "@daily/protocol"

type ProjectEditor = {type: "create"} | {type: "edit"; id: Branch["id"]}

export function useProjectsForm() {
  const branchesStore = useBranchesStore()

  const editor = ref<ProjectEditor | null>(null)
  const newProjectName = ref("")
  const newProjectEmoji = ref<string | null>(null)
  const editingName = ref("")
  const editingEmoji = ref<string | null>(null)

  const isCreating = computed(() => editor.value?.type === "create")
  const editingId = computed(() => (editor.value?.type === "edit" ? editor.value.id : null))

  function startCreate() {
    cancelEdit()
    editor.value = {type: "create"}
    newProjectName.value = ""
    newProjectEmoji.value = null
  }

  function cancelCreate() {
    editor.value = null
    newProjectName.value = ""
    newProjectEmoji.value = null
  }

  function startEdit(branch: Branch) {
    if (branch.id === NO_PROJECT_ID) return
    cancelCreate()
    editor.value = {type: "edit", id: branch.id}
    editingName.value = branch.name
    editingEmoji.value = branch.emoji ?? null
  }

  function cancelEdit() {
    editor.value = null
    editingName.value = ""
    editingEmoji.value = null
  }

  async function createProject() {
    const name = newProjectName.value.trim()
    if (!name) return

    const created = await branchesStore.createBranch(name, newProjectEmoji.value)
    if (!created) {
      toasts.error("Failed to create project")
      return
    }

    cancelCreate()
    toasts.success("Project created")
  }

  async function renameProject(id: Branch["id"]) {
    const name = editingName.value.trim()
    if (!name) return
    if (id === NO_PROJECT_ID) {
      toasts.error("No project cannot be renamed")
      return
    }

    const updated = await branchesStore.updateBranchName(id, name, editingEmoji.value)
    if (!updated) {
      toasts.error("Failed to update project")
      return
    }

    cancelEdit()
    toasts.success("Project updated")
  }

  async function deleteProject(branch: Branch) {
    if (branch.id === NO_PROJECT_ID) {
      toasts.error("No project cannot be deleted")
      return
    }

    const deleted = await branchesStore.deleteBranch(branch.id)
    if (!deleted) {
      toasts.error("Failed to delete project")
      return
    }

    toasts.success("Project deleted")
  }

  return {
    editor,
    newProjectName,
    newProjectEmoji,
    editingName,
    editingEmoji,
    isCreating,
    editingId,
    startCreate,
    cancelCreate,
    startEdit,
    cancelEdit,
    createProject,
    renameProject,
    deleteProject,
  }
}

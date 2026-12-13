<script setup lang="ts">
import {computed, ref, useTemplateRef} from "vue"
import {useEventListener} from "@vueuse/core"

import {isMilestoneOverdue, milestoneCompletion} from "@daily/protocol"
import {getToday, toDateLabel} from "@daily/std"

import {useTaskColumns} from "@/composables/tasks/useTaskColumns"
import {useBaseModal} from "@/composables/useBaseModal"
import {TASK_COLUMNS} from "@/constants/ui"
import {useMilestonesStore} from "@/stores/milestones"
import BaseButton from "@/ui/base/BaseButton"
import BaseIcon from "@/ui/base/BaseIcon.vue"
import BaseModal from "@/ui/base/BaseModal.vue"
import BaseTag from "@/ui/base/BaseTag"
import MilestoneIcon from "@/ui/common/(icons)/MilestoneIcon.vue"
import ProjectIcon from "@/ui/common/(icons)/ProjectIcon.vue"
import {getProjectName} from "@/utils/projects/getProjectName"
import {cn} from "@/utils/ui/tailwindcss"
import {useSearch} from "./composables/useSearch"
import {useSearchFilters} from "./composables/useSearchFilters"
import {useSearchTaskNavigation} from "./composables/useSearchTaskNavigation"
import {formatPlannedDate} from "./utils/date/formatPlannedDate"
import {highlightElement} from "./utils/highlightElement"
import FilterDisclosure from "./{fragments}/FilterDisclosure.vue"
import FilterOption from "./{fragments}/FilterOption.vue"
import PlannedDatePicker from "./{fragments}/PlannedDatePicker.vue"
import SearchInput from "./{fragments}/SearchInput.vue"
import SearchResultItem from "./{fragments}/SearchResultItem.vue"
import {SEARCH_MODAL_ID} from "./constants"

import type {TaskSearchResult} from "@daily/protocol"

type FilterGroup = "date" | "projects" | "milestones" | "tags" | "status"

const emit = defineEmits<{close: []}>()

const milestonesStore = useMilestonesStore()
const {stack} = useBaseModal()

const expanded = ref<FilterGroup | null>(null)
const popupTargetRef = useTemplateRef("popupTarget")
const datePickerRef = useTemplateRef("datePicker")

const {selection, filters, projects, milestones, tags, days, plannedDate, toggleProject, toggleMilestone, toggleTag, toggleStatus, resetFilters} =
  useSearchFilters()
const {query, byId, items, total, isSearching, hasPageError, hasRefreshError, hasCriteria, loadMore, retryRefresh} = useSearch(filters)
const {prepareNavigation} = useSearchTaskNavigation()
const {revealTask} = useTaskColumns()

const dateSummary = computed(() => formatPlannedDate(plannedDate.value))
const projectSummary = computed(() =>
  summarize(projects.value.filter(({id}) => selection.value.projectIds.includes(id)).map(getProjectName), "All projects"),
)
const milestoneSummary = computed(() =>
  summarize(
    milestones.value.filter(({id}) => selection.value.milestoneIds.includes(id)).map(({name}) => name),
    "All milestones",
  ),
)
const tagSummary = computed(() =>
  summarize(
    selection.value.tagNames.map((name) => `#${name}`),
    "All tags",
  ),
)
const statusSummary = computed(() =>
  summarize(
    TASK_COLUMNS.filter(({status}) => selection.value.statuses.includes(status)).map(({label}) => label),
    "All statuses",
  ),
)
const resultCount = computed(() => {
  if (!hasCriteria.value || hasPageError.value || (isSearching.value && !items.value.length)) return ""
  return total.value === 1 ? "1 task" : `${total.value.toLocaleString()} tasks`
})
const today = getToday()

function toggleGroup(group: FilterGroup) {
  expanded.value = expanded.value === group ? null : group
}

function onBackdropClick() {
  if (!datePickerRef.value?.dismissDraft()) emit("close")
}

function onKeydown(event: KeyboardEvent) {
  if (event.key !== "Escape") return
  const top = stack.value.at(-1)
  if (top?.id !== SEARCH_MODAL_ID || top.closing || !datePickerRef.value?.dismissDraft()) return
  event.preventDefault()
  event.stopPropagation()
}

function summarize(labels: string[], fallback: string) {
  if (labels.length > 1) return `${labels.length} selected`
  return labels[0] ?? fallback
}

function getStatusIconClasses(textClass: string) {
  return cn("size-3.5 shrink-0", textClass)
}

async function navigateToTask(result: TaskSearchResult) {
  const destination = await prepareNavigation(result)
  if (destination === null) return

  emit("close")

  if (destination === "board" && (await revealTask(result.task.id))) highlightElement(result.task.id)
}

useEventListener(window, "keydown", onKeydown, {capture: true})
</script>

<template>
  <BaseModal
    role="dialog"
    aria-modal="true"
    aria-label="Search tasks"
    container-class="h-[min(730px,calc(100dvh-3rem))] w-[min(1240px,calc(100vw-2rem))] rounded-xl shadow-xl"
    content-class="min-h-0 overflow-visible p-0 md:p-0"
    @close="onBackdropClick"
  >
    <div
      class="grid h-full min-h-0 grid-rows-[minmax(0,2fr)_minmax(0,3fr)] overflow-hidden rounded-xl min-[721px]:grid-cols-[min(360px,48%)_minmax(0,1fr)] min-[721px]:grid-rows-1"
    >
      <aside class="border-base-300 flex min-h-0 min-w-0 flex-col border-b min-[721px]:border-b-0 min-[721px]:border-r" aria-label="Search controls">
        <div class="px-4 pb-1 pt-4">
          <SearchInput v-model="query" v-model:by-id="byId" />
          <div class="mt-2 flex items-center justify-between">
            <h2 class="text-sm font-semibold">Filters</h2>
            <BaseButton type="button" variant="ghost-muted" size="sm" :disabled="!filters" @click="resetFilters">Reset filters</BaseButton>
          </div>
        </div>
        <div class="min-h-0 overflow-y-auto px-4 pb-3">
          <FilterDisclosure label="Planned date" icon="calendar" :summary="dateSummary" :expanded="expanded === 'date'" @toggle="toggleGroup('date')">
            <PlannedDatePicker v-if="popupTargetRef" ref="datePicker" v-model="plannedDate" :days="days" :popup-target="popupTargetRef!" />
          </FilterDisclosure>

          <FilterDisclosure
            label="Projects"
            icon="project"
            :summary="projectSummary"
            :expanded="expanded === 'projects'"
            @toggle="toggleGroup('projects')"
          >
            <div class="grid gap-0.5">
              <FilterOption
                v-for="project in projects"
                :key="project.id"
                :selected="selection.projectIds.includes(project.id)"
                @click="toggleProject(project.id)"
              >
                <ProjectIcon :project="project" class="size-3.5 shrink-0" />
                <span class="min-w-0 flex-1 truncate">{{ getProjectName(project) }}</span>
              </FilterOption>
            </div>
          </FilterDisclosure>

          <FilterDisclosure
            label="Milestones"
            icon="milestone"
            :summary="milestoneSummary"
            :expanded="expanded === 'milestones'"
            @toggle="toggleGroup('milestones')"
          >
            <div class="grid gap-0.5">
              <FilterOption
                v-for="milestone in milestones"
                :key="milestone.id"
                :selected="selection.milestoneIds.includes(milestone.id)"
                @click="toggleMilestone(milestone.id)"
              >
                <MilestoneIcon
                  :completion="milestoneCompletion(milestone.progress)"
                  :overdue="isMilestoneOverdue(milestone, milestone.progress, today)"
                  :size="13"
                />
                <span class="min-w-0 flex-1 truncate" :title="milestone.name">{{ milestone.name }}</span>
                <span class="text-base-content/70 flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[10px] tabular-nums">
                  <span v-if="milestone.targetDate">{{ toDateLabel(milestone.targetDate, {short: true, year: false}) }}</span>
                  <span>{{ milestone.progress.total }} tasks</span>
                  <span>{{ Math.round(milestoneCompletion(milestone.progress) * 100) }}%</span>
                </span>
              </FilterOption>
              <p v-if="!milestones.length" class="text-base-content/70 px-1.5 py-1 text-xs">No milestones in these projects</p>
            </div>
          </FilterDisclosure>

          <FilterDisclosure label="Tags" icon="tags" :summary="tagSummary" :expanded="expanded === 'tags'" @toggle="toggleGroup('tags')">
            <div class="flex flex-wrap gap-1">
              <BaseTag
                v-for="tag in tags"
                :key="tag.name"
                :tag
                selectable
                :active="selection.tagNames.includes(tag.name)"
                :aria-pressed="selection.tagNames.includes(tag.name)"
                @click="toggleTag(tag.name)"
              />
              <p v-if="!tags.length" class="text-base-content/70 px-1.5 py-1 text-xs">No tags in these projects</p>
            </div>
          </FilterDisclosure>

          <FilterDisclosure
            label="Status"
            icon="list-checks"
            :summary="statusSummary"
            :expanded="expanded === 'status'"
            @toggle="toggleGroup('status')"
          >
            <div class="grid gap-0.5">
              <FilterOption
                v-for="column in TASK_COLUMNS"
                :key="column.status"
                :selected="selection.statuses.includes(column.status)"
                @click="toggleStatus(column.status)"
              >
                <BaseIcon :name="column.icon" :class="getStatusIconClasses(column.textClass)" />
                <span>{{ column.label }}</span>
              </FilterOption>
            </div>
          </FilterDisclosure>
        </div>
      </aside>

      <section aria-label="Results" class="flex min-h-0 min-w-0 flex-col">
        <header class="border-base-300 min-h-12.5 flex shrink-0 items-center justify-between gap-2 border-b px-4">
          <h2 class="text-sm font-semibold">Results</h2>
          <span class="text-base-content/70 text-xs tabular-nums" aria-live="polite">{{ resultCount }}</span>
        </header>
        <div v-if="hasRefreshError" class="border-base-300 flex shrink-0 items-center justify-between gap-2 border-b px-4 py-2">
          <p class="text-error text-xs" role="status">Couldn’t refresh results.</p>
          <BaseButton type="button" variant="secondary" size="sm" @click="retryRefresh">Retry</BaseButton>
        </div>
        <div :aria-busy="isSearching" class="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-3">
          <template v-if="items.length">
            <div class="grid min-w-0 gap-2">
              <SearchResultItem
                v-for="result in items"
                :key="result.task.id"
                :result
                :query="byId ? '' : query"
                :milestone-name="result.task.milestoneId ? (milestonesStore.milestonesMap.get(result.task.milestoneId)?.name ?? null) : null"
                @open="navigateToTask(result)"
              />
            </div>
            <p v-if="hasPageError" class="text-error mt-3 text-center text-xs">Couldn’t load more results. Try again.</p>
            <BaseButton
              v-if="items.length < total"
              class="mt-3 self-center"
              type="button"
              variant="secondary"
              size="sm"
              :loading="isSearching"
              @click="loadMore"
            >
              Load more
            </BaseButton>
          </template>

          <div v-else class="m-auto flex max-w-60 flex-col items-center gap-1.5 p-3 text-center">
            <BaseIcon v-if="isSearching" name="spinner" class="text-base-content/65 size-6 animate-spin" />
            <p v-if="isSearching" class="text-base-content/70 text-sm" role="status">Searching…</p>
            <template v-else-if="hasPageError">
              <BaseIcon name="alert-circle" class="text-error mb-1 size-8" />
              <p class="text-sm font-semibold">Couldn’t search tasks</p>
              <p class="text-base-content/70 text-xs">Change the search text or a filter to try again.</p>
            </template>
            <template v-else-if="hasCriteria">
              <BaseIcon name="empty" class="text-base-content/55 mb-1 size-9" />
              <p class="text-sm font-semibold">No tasks found</p>
              <p class="text-base-content/70 text-xs">Try a different search term or clear a filter.</p>
            </template>
            <template v-else>
              <BaseIcon name="search" class="text-base-content/55 mb-1 size-9" />
              <p class="text-sm font-semibold">{{ byId ? "Enter a full task ID" : "Search across all tasks" }}</p>
              <p v-if="!byId" class="text-base-content/70 text-xs">Enter text or select a filter.</p>
            </template>
          </div>
        </div>
      </section>
    </div>

    <div ref="popupTarget" />
  </BaseModal>
</template>

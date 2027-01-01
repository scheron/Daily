<script setup lang="ts">
import {computed, nextTick, ref, useId, useTemplateRef, watch} from "vue"
import {useEventListener} from "@vueuse/core"
import {storeToRefs} from "pinia"

import {watchTaskChipPreview} from "@/composables/watchTaskChipPreview"
import {watchFocusTrap} from "@/composables/watchFocusTrap"
import {useTaskEditorStore} from "@/stores/task-editor"
import TaskPreviewPopup from "@/ui/common/(misc)/TaskPreviewPopup"
import {useEditorShortcuts} from "./composables/useEditorShortcuts"
import {provideTaskPreviewDismiss} from "./composables/useNestedEditorEscape"
import {useReferencedTaskNavigation} from "./composables/useReferencedTaskNavigation"
import {openedSubtaskId} from "./composables/useSubtaskEditorOpen"
import {useTaskEditor} from "./composables/useTaskEditor"
import {animatePanel} from "./utils/animatePanel"
import {getTaskTitle} from "./utils/getTaskTitle"
import Comments from "./{fragments}/Comments"
import CommentView from "./{fragments}/CommentView"
import Details from "./{fragments}/Details"
import Editor from "./{fragments}/Editor.vue"
import Footer from "./{fragments}/Footer.vue"
import Subtasks from "./{fragments}/Subtasks"
import SubtaskView from "./{fragments}/SubtaskView"
import Toolbar from "./{fragments}/Toolbar.vue"
import {nestedTarget} from "./nestedTarget"

import type {Task} from "@daily/protocol"

const props = defineProps<{width: number}>()

let savedScrollTop = 0

const taskEditorStore = useTaskEditorStore()
const {subtaskDraft} = storeToRefs(taskEditorStore)

const panelRef = useTemplateRef<HTMLElement>("panel")
const scrollerRef = useTemplateRef<HTMLElement>("scroller")
const taskPreviewRef = useTemplateRef<InstanceType<typeof TaskPreviewPopup>>("taskPreview")
const subtaskViewRef = useTemplateRef<InstanceType<typeof SubtaskView>>("subtaskView")
const commentViewRef = useTemplateRef<InstanceType<typeof CommentView>>("commentView")
const isFirstLineOut = ref(false)
const previewId = useId()

const panelStyle = computed(() => ({width: `${props.width}px`}))
const surfaceStyle = computed(() => ({width: `${props.width - 8}px`}))

const {isOpen, activeTask, isNew, editingTaskId, localContent} = useTaskEditor()

const toolbarTitle = computed(() => (isFirstLineOut.value ? getTaskTitle(localContent.value) : ""))

const {openReferencedTask: navigateToReferencedTask} = useReferencedTaskNavigation()
watchFocusTrap(panelRef, isOpen)
useEditorShortcuts()
watchTaskChipPreview(panelRef, {
  show: (taskId, event, anchor) => taskPreviewRef.value?.show(taskId, event, anchor),
  leave: (event, anchor) => taskPreviewRef.value?.leave(event, anchor),
})
provideTaskPreviewDismiss(() => {
  if (!taskPreviewRef.value?.isVisible) return false
  taskPreviewRef.value.hide()
  return true
})

function updateFirstLineOut() {
  if (nestedTarget.value) return
  const scroller = scrollerRef.value
  const line = scroller?.querySelector(".markdown-editor .tiptap > :first-child")
  isFirstLineOut.value = !!scroller && !!line && line.getBoundingClientRect().bottom <= scroller.getBoundingClientRect().top
}

async function openReferencedTask(taskId: Task["id"]) {
  taskPreviewRef.value?.hide()

  const flushed = await (subtaskViewRef.value?.flush() ?? commentViewRef.value?.flush() ?? Promise.resolve(true))
  if (!flushed) return

  await navigateToReferencedTask(taskId)
}

function onEnter(el: Element, done: () => void) {
  animatePanel(el as HTMLElement, true).then(done, done)
}

function onLeave(el: Element, done: () => void) {
  animatePanel(el as HTMLElement, false).then(done, done)
}

useEventListener(scrollerRef, "scroll", updateFirstLineOut, {passive: true})

watch([editingTaskId, isNew], () => {
  taskPreviewRef.value?.hide()
  nestedTarget.value = null
  savedScrollTop = 0
  isFirstLineOut.value = false
  scrollerRef.value?.scrollTo({top: 0})
})

watch(subtaskDraft, (draft) => {
  if (!draft && nestedTarget.value?.kind === "subtask-draft") nestedTarget.value = null
})

watch(nestedTarget, async (id, previous) => {
  taskPreviewRef.value?.hide()
  if (id && !previous) savedScrollTop = scrollerRef.value?.scrollTop ?? 0
  if (id || !previous) return
  await nextTick()
  scrollerRef.value?.scrollTo({top: savedScrollTop})
})

watch(isOpen, async (open) => {
  if (!open || isNew.value) return
  await nextTick()
  panelRef.value?.focus()
})
</script>

<template>
  <Transition :css="false" @enter="onEnter" @leave="onLeave">
    <aside v-if="isOpen" class="relative h-full shrink-0 py-2 pr-2" :style="panelStyle">
      <div class="dock-surface h-full overflow-hidden rounded-2xl" :style="surfaceStyle">
        <div ref="panel" tabindex="-1" class="flex h-full w-full flex-col overflow-hidden outline-none" :style="surfaceStyle">
          <Toolbar v-show="!nestedTarget" :title="toolbarTitle" />

          <template v-if="activeTask">
            <SubtaskView
              v-if="openedSubtaskId"
              ref="subtaskView"
              :key="editingTaskId ?? 'new'"
              :subtask-id="openedSubtaskId"
              @open-task="openReferencedTask"
            />

            <SubtaskView
              v-else-if="nestedTarget?.kind === 'subtask-draft' && subtaskDraft"
              ref="subtaskView"
              key="draft"
              @open-task="openReferencedTask"
            />

            <CommentView
              v-else-if="nestedTarget?.kind === 'comment'"
              ref="commentView"
              :key="nestedTarget.id"
              :comment-id="nestedTarget.id"
              @open-task="openReferencedTask"
            />

            <div v-show="!nestedTarget" ref="scroller" class="min-h-0 flex-1 overflow-y-auto">
              <div class="flex min-h-full flex-col">
                <Details :task="activeTask" />
                <Editor @open-task="openReferencedTask" />
                <Subtasks />
                <Comments @open-task="openReferencedTask" />
              </div>
            </div>

            <Footer v-show="!nestedTarget" />
          </template>
        </div>
      </div>

      <TaskPreviewPopup :id="previewId" ref="taskPreview" :alignment="panelRef" placement="left" />
    </aside>
  </Transition>
</template>

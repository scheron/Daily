<script setup lang="ts">
import {computed, nextTick, ref, useTemplateRef, watch} from "vue"
import {useEventListener} from "@vueuse/core"
import {storeToRefs} from "pinia"

import {watchFocusTrap} from "@/composables/watchFocusTrap"
import {useTaskEditorStore} from "@/stores/task-editor"
import {useEditorShortcuts} from "./composables/useEditorShortcuts"
import {openedSubtaskId} from "./composables/useSubtaskEditorOpen"
import {useTaskActivity} from "./composables/useTaskActivity"
import {useTaskEditor} from "./composables/useTaskEditor"
import {animatePanel} from "./utils/animatePanel"
import {getTaskTitle} from "./utils/getTaskTitle"
import Comments from "./{fragments}/Comments"
import CommentView from "./{fragments}/CommentView.vue"
import Details from "./{fragments}/Details"
import Editor from "./{fragments}/Editor.vue"
import Footer from "./{fragments}/Footer.vue"
import Subtasks from "./{fragments}/Subtasks"
import SubtaskView from "./{fragments}/SubtaskView"
import Toolbar from "./{fragments}/Toolbar.vue"
import {nestedTarget} from "./nestedTarget"

const props = defineProps<{width: number}>()

let savedScrollTop = 0

const {subtaskDraft} = storeToRefs(useTaskEditorStore())

const panelRef = useTemplateRef<HTMLElement>("panel")
const scrollerRef = useTemplateRef<HTMLElement>("scroller")
const isFirstLineOut = ref(false)

const panelStyle = computed(() => ({width: `${props.width}px`}))
const surfaceStyle = computed(() => ({width: `${props.width - 8}px`}))

const {isOpen, activeTask, isNew, editingTaskId, localContent} = useTaskEditor()
const activity = useTaskActivity()

const toolbarTitle = computed(() => (isFirstLineOut.value ? getTaskTitle(localContent.value) : ""))

watchFocusTrap(panelRef, isOpen)
useEditorShortcuts()

function updateFirstLineOut() {
  if (nestedTarget.value) return
  const scroller = scrollerRef.value
  const line = scroller?.querySelector(".markdown-editor .tiptap > :first-child")
  isFirstLineOut.value = !!scroller && !!line && line.getBoundingClientRect().bottom <= scroller.getBoundingClientRect().top
}

function onEnter(el: Element, done: () => void) {
  animatePanel(el as HTMLElement, true).then(done, done)
}

function onLeave(el: Element, done: () => void) {
  animatePanel(el as HTMLElement, false).then(done, done)
}

useEventListener(scrollerRef, "scroll", updateFirstLineOut, {passive: true})

watch([editingTaskId, isNew], () => {
  nestedTarget.value = null
  savedScrollTop = 0
  isFirstLineOut.value = false
  scrollerRef.value?.scrollTo({top: 0})
})

watch(subtaskDraft, (draft) => {
  if (!draft && nestedTarget.value?.kind === "subtask-draft") nestedTarget.value = null
})

watch(nestedTarget, async (id, previous) => {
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
            <SubtaskView v-if="openedSubtaskId" :key="editingTaskId ?? 'new'" :subtask-id="openedSubtaskId" />

            <SubtaskView v-else-if="nestedTarget?.kind === 'subtask-draft' && subtaskDraft" key="draft" />

            <CommentView v-else-if="nestedTarget?.kind === 'comment'" :key="nestedTarget.id" :comment-id="nestedTarget.id" />

            <Comments v-else-if="nestedTarget?.kind === 'activity'" :activity="activity" full />

            <div v-show="!nestedTarget" ref="scroller" class="min-h-0 flex-1 overflow-y-auto">
              <div class="flex min-h-full flex-col">
                <Details :task="activeTask" />
                <Editor />
                <Subtasks />
                <Comments :activity="activity" />
              </div>
            </div>

            <Footer v-show="!nestedTarget" />
          </template>
        </div>
      </div>
    </aside>
  </Transition>
</template>

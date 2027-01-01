<script setup lang="ts">
import {computed} from "vue"

import {toLocaleDateTime, toLocaleTime} from "@daily/std"

import {ASSISTANT_TASK_URL_PREFIX} from "@shared/constants/assistant"
import {useCopyToClipboard} from "@/composables/useCopyToClipboard"
import {toasts} from "@/composables/useToasts"
import {useAiStore} from "@/stores/ai"
import {useTasksStore} from "@/stores/tasks"
import BaseButton from "@/ui/base/BaseButton"
import {resolveTaskChip} from "@/utils/tasks/resolveTaskChip"
import {cn} from "@/utils/ui/tailwindcss"
import {canLinkTasks} from "./utils/canLinkTasks"
import {openTaskLink} from "./utils/openTaskLink"
import {tokenizeUserMessage} from "./utils/tokenizeUserMessage"
import ChatMarkdown from "./{fragments}/ChatMarkdown"
import MessageReasoning from "./{fragments}/MessageReasoning.vue"
import ToolCallGroup from "./{fragments}/ToolCallGroup"

import "@/utils/tasks/taskChip.css"

import type {Task} from "@daily/protocol"
import type {AgentMessageSegment, AIMessage} from "@shared/types/ai"
import type {ToolSegment} from "./types"

type ReasoningSegment = Extract<AgentMessageSegment, {kind: "reasoning"}>
type SegmentBlock = {kind: "reasoning"; segment: ReasoningSegment} | {kind: "tools"; tools: ToolSegment[]}

const props = defineProps<{
  message: AIMessage
  canRetry?: boolean
  isLast?: boolean
  precedingIsUser?: boolean
}>()
defineEmits<{
  retry: []
}>()

const aiStore = useAiStore()
const tasksStore = useTasksStore()

const isUser = computed(() => props.message.role === "user")
const hasTaskLinks = computed(() => canLinkTasks(props.message))
const isStreaming = computed(() => props.message.status === "streaming")
const hasFinalContent = computed(() => (props.message.content?.length ?? 0) > 0)
const canRetryFailed = computed(() => props.message.status === "failed" && props.isLast && props.precedingIsUser)
const formattedTime = computed(() => toLocaleTime(props.message.timestamp))

const blocks = computed<SegmentBlock[]>(() => {
  const out: SegmentBlock[] = []
  for (const seg of props.message.segments ?? []) {
    if (seg.kind === "tool") {
      const last = out.at(-1)
      if (last?.kind === "tools") last.tools.push(seg)
      else out.push({kind: "tools", tools: [seg]})
    } else {
      out.push({kind: "reasoning", segment: seg})
    }
  }
  return out
})

const userSegments = computed(() =>
  isUser.value ? tokenizeUserMessage(props.message.content, (taskId) => resolveTaskChip(taskId, tasksStore.findTaskById)) : [],
)

const rootClass = computed(() => cn("flex", [isUser.value ? "justify-end" : "justify-start"]))

const {copyToClipboard, isCopied: isMessageCopied} = useCopyToClipboard({onSuccess: () => toasts.success("Message copied")})

function copyMessage() {
  copyToClipboard(props.message.content)
}

function onUserChipClick(taskId: Task["id"], event: MouseEvent) {
  if (openTaskLink(ASSISTANT_TASK_URL_PREFIX + taskId, {taskLinks: true, button: event.button})) event.preventDefault()
}
</script>

<template>
  <div :class="rootClass">
    <div v-if="!isUser" class="group flex w-full gap-3">
      <div class="min-w-0 flex-1">
        <div class="ai-message-content flex select-text flex-col gap-2 text-sm">
          <template v-for="(block, i) in blocks" :key="i">
            <MessageReasoning
              v-if="block.kind === 'reasoning'"
              :text="block.segment.text"
              :duration-ms="block.segment.durationMs"
              :streaming="isStreaming && i === blocks.length - 1"
              :collapsed="hasFinalContent"
            />
            <ToolCallGroup v-else :tools="block.tools" :streaming="isStreaming && i === blocks.length - 1" />
          </template>

          <ChatMarkdown v-if="message.content" :text="message.content" :task-links="hasTaskLinks" />

          <p v-if="message.status === 'cancelled'" class="text-base-content/50 text-xs italic">Generation stopped.</p>

          <template v-else-if="message.status === 'failed'">
            <p class="text-error text-xs">{{ message.error ?? "Failed" }}</p>
            <BaseButton v-if="canRetryFailed" variant="ghost" icon="refresh" class="self-start" @click="aiStore.retryMessage"> Retry </BaseButton>
          </template>
        </div>

        <div v-if="!isStreaming" class="mt-1 flex items-center gap-1.5">
          <span v-tooltip="toLocaleDateTime(message.timestamp)" class="text-base-content/30 text-[10px]">{{ formattedTime }}</span>
          <BaseButton
            v-if="hasFinalContent"
            variant="faint"
            :icon="isMessageCopied ? 'check' : 'copy'"
            size="xs"
            tooltip="Copy"
            class="opacity-0 transition group-hover:opacity-100"
            @click="copyMessage"
          />
        </div>
      </div>
    </div>

    <div v-else class="group max-w-[85%]">
      <div class="bg-base-200 border-base-300 rounded-2xl rounded-br-sm border px-3.5 py-2">
        <p class="select-text whitespace-pre-wrap break-words text-sm">
          <template v-for="(segment, index) in userSegments" :key="index">
            <button
              v-if="segment.kind === 'chip'"
              type="button"
              class="daily-task-chip"
              :data-task-status="segment.chip.status"
              :data-task-chip="segment.chip.id"
              :aria-label="`Open task ${segment.chip.hash} (${segment.chip.label})`"
              @click="onUserChipClick(segment.chip.id, $event)"
              @auxclick="onUserChipClick(segment.chip.id, $event)"
            >
              <svg class="daily-task-chip-icon" aria-hidden="true" fill="currentColor">
                <use :href="`#${segment.chip.icon}`" />
              </svg>
              <span>{{ segment.chip.hash }}</span>
            </button>
            <template v-else>{{ segment.text }}</template>
          </template>
        </p>
      </div>
      <div class="mt-1 flex items-center justify-end gap-1.5">
        <BaseButton v-if="canRetry" variant="faint" icon="refresh" size="xs" @click="$emit('retry')" />
        <BaseButton
          variant="faint"
          icon="copy"
          size="xs"
          tooltip="Copy"
          aria-label="Copy message"
          class="opacity-0 transition group-hover:opacity-100"
          @click="copyMessage"
        />
        <span v-tooltip="toLocaleDateTime(message.timestamp)" class="text-base-content/30 text-[10px]">{{ formattedTime }}</span>
      </div>
    </div>
  </div>
</template>

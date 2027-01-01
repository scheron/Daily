<script setup lang="ts">
import {computed, nextTick, onMounted, useTemplateRef, watch} from "vue"
import {until} from "@vueuse/core"
import {storeToRefs} from "pinia"

import {toDateLabel} from "@daily/std"

import {useCopyToClipboard} from "@/composables/useCopyToClipboard"
import {watchTaskChipPreview} from "@/composables/watchTaskChipPreview"
import {toasts} from "@/composables/useToasts"
import {useAiStore} from "@/stores/ai"
import {useThemeStore} from "@/stores/theme"
import BaseButton from "@/ui/base/BaseButton"
import BaseIcon from "@/ui/base/BaseIcon.vue"
import TaskPreviewPopup from "@/ui/common/(misc)/TaskPreviewPopup"
import WaveText from "@/ui/common/(misc)/WaveText.vue"
import {useStickToBottom} from "./composables/useStickToBottom"
import {useTyping} from "./composables/useTyping"
import ConnectionErrorAiCard from "./{fragments}/(cards)/ConnectionErrorAiCard.vue"
import DisabledAiCard from "./{fragments}/(cards)/DisabledAiCard.vue"
import NoLocalModelAiCard from "./{fragments}/(cards)/NoLocalModelAiCard.vue"
import OnboardingAiCard from "./{fragments}/(cards)/OnboardingAiCard.vue"
import ThinkErrorAiCard from "./{fragments}/(cards)/ThinkErrorAiCard.vue"
import ToolConfirmationCard from "./{fragments}/(cards)/ToolConfirmationCard.vue"
import ChatForm from "./{fragments}/ChatForm"
import ChatMessage from "./{fragments}/ChatMessage"

import type {AIProvider} from "@daily/protocol"

useThemeStore()
const aiStore = useAiStore()

const {isConnectionLoading} = storeToRefs(aiStore)

const messagesContainerRef = useTemplateRef<HTMLElement>("messagesContainer")
const taskPreviewRef = useTemplateRef<InstanceType<typeof TaskPreviewPopup>>("taskPreview")

const activeProvider = computed(() => aiStore.config?.provider ?? "openai")
const activeModel = computed(() => {
  if (!aiStore.config) return ""
  if (aiStore.config.provider === "openai") return aiStore.config.openai?.model ?? ""
  return aiStore.config.local?.model ?? ""
})

const installedLocalModels = computed(() => aiStore.installedLocalModels)
const isNoLocalModel = computed(() => aiStore.config?.provider === "local" && installedLocalModels.value.length === 0)

const retryableMessageId = computed(() => {
  if (aiStore.isThinkLoading) return null

  const last = aiStore.messages.at(-1)
  if (last?.role === "user") return last.id
  return null
})

const showThinkingSpinner = computed(() => {
  if (!aiStore.isThinkLoading) return false
  const last = aiStore.messages.at(-1)
  if (!last || last.role === "user") return true
  if (last.status === "streaming") {
    const hasContent = (last.content?.length ?? 0) > 0
    const hasSegment = (last.segments?.length ?? 0) > 0
    return !hasContent && !hasSegment
  }
  return false
})

const {copyToClipboard, isCopied: isConversationCopied} = useCopyToClipboard({onSuccess: () => toasts.success("Conversation copied")})
const {startTyping, stopTyping, renderTyping} = useTyping()
const {isAwayFromBottom, scrollToBottom} = useStickToBottom(messagesContainerRef)
watchTaskChipPreview(messagesContainerRef, {
  show: (taskId, event, anchor) => taskPreviewRef.value?.show(taskId, event, anchor),
  leave: (event, anchor) => taskPreviewRef.value?.leave(event, anchor),
  includeTaskLinks: true,
})

function copyConversation() {
  const text = aiStore.messages.map((message) => `**${message.role === "user" ? "You" : "Assistant"}:** ${message.content}`).join("\n\n")
  copyToClipboard(text)
}

async function handleSelectModel(provider: AIProvider, model: string) {
  await aiStore.selectModel(provider, model)
}

async function handleSelectRemoteModel(model: string) {
  await aiStore.selectModel("openai", model)
}

watch(isConnectionLoading, (newVal) => {
  if (newVal) {
    startTyping("Connecting to AI...")
  } else {
    stopTyping()
  }
})

onMounted(async () => {
  window.BridgeIPC.send("window:ready")
  aiStore.loadLocalModels()
  await until(messagesContainerRef).toBeTruthy()
  await nextTick()
  scrollToBottom()
})
</script>

<template>
  <div class="bg-base-100 flex h-dvh w-dvw flex-col overflow-hidden">
    <header class="h-header grid shrink-0 select-none grid-cols-[1fr_auto_1fr] items-center" style="-webkit-app-region: drag">
      <div></div>
      <span v-if="aiStore.chatTimeStarted && aiStore.hasMessages" class="text-base-content/70 text-sm">
        {{ toDateLabel(aiStore.chatTimeStarted) }}
      </span>
      <span v-else></span>
      <div v-if="aiStore.hasMessages" class="flex items-center justify-end gap-1 pr-3" style="-webkit-app-region: no-drag">
        <BaseButton variant="ghost" :icon="isConversationCopied ? 'check' : 'copy'" size="sm" tooltip="Copy conversation" @click="copyConversation" />
        <BaseButton variant="ghost" icon="trash" size="sm" tooltip="Clear chat" @click="aiStore.clearHistory" />
      </div>
      <div v-else></div>
    </header>
    <div class="min-h-0 flex-1">
      <div class="flex h-full flex-col">
        <template v-if="aiStore.isConnectionLoading">
          <div class="flex h-full flex-col items-center justify-center">
            <div class="text-base-content/60 relative flex w-full items-center justify-center">
              <BaseIcon name="logo" class="size-16 animate-pulse" />
              <h3 class="text-base-content absolute bottom-0 left-1/2 mb-2 -translate-x-1/2 translate-y-12 text-base font-light">
                {{ renderTyping("Connecting to AI...") }}
              </h3>
            </div>
          </div>
        </template>

        <template v-else>
          <div v-if="aiStore.isDisabled" class="flex size-full w-full items-center justify-center">
            <DisabledAiCard />
          </div>
          <div v-else-if="aiStore.isConnectionError && isNoLocalModel" class="flex size-full w-full items-center justify-center">
            <NoLocalModelAiCard :remote-models="aiStore.remoteModels" @select-remote-model="handleSelectRemoteModel" />
          </div>
          <div v-else-if="aiStore.isConnectionError" class="flex size-full w-full items-center justify-center">
            <ConnectionErrorAiCard @retry="aiStore.checkConnection" />
          </div>

          <template v-else>
            <OnboardingAiCard v-if="!aiStore.hasMessages" />

            <TaskPreviewPopup v-else id="assistant-task-preview" ref="taskPreview" placement="top">
              <div class="relative min-h-0 flex-1">
                <div ref="messagesContainer" class="h-full space-y-5 overflow-y-auto px-4 pb-10 pt-3">
                  <ChatMessage
                    v-for="(msg, idx) in aiStore.messages"
                    :key="msg.id"
                    :message="msg"
                    :can-retry="msg.id === retryableMessageId"
                    :is-last="idx === aiStore.messages.length - 1"
                    :preceding-is-user="aiStore.messages[idx - 1]?.role === 'user'"
                    @retry="aiStore.retryMessage"
                  />

                  <ToolConfirmationCard
                    v-if="aiStore.pendingConfirmation"
                    :confirmation="aiStore.pendingConfirmation"
                    @confirm="aiStore.confirmPendingToolCall"
                    @cancel="aiStore.cancelPendingToolCall"
                  />

                  <ThinkErrorAiCard v-if="aiStore.isThinkError && retryableMessageId" @retry="aiStore.retryMessage" />

                  <div v-if="showThinkingSpinner" class="flex items-start gap-3">
                    <div class="text-base-content/60 pt-1 text-sm">
                      <WaveText text="Thinking..." />
                    </div>
                  </div>
                </div>

                <BaseButton v-if="isAwayFromBottom" variant="floating" icon="chevron-down" class="absolute bottom-3 right-4" @click="scrollToBottom" />
              </div>
            </TaskPreviewPopup>

            <ChatForm
              v-focus-on-mount
              :active-provider="activeProvider"
              :active-model="activeModel"
              :local-models="installedLocalModels"
              :remote-models="aiStore.remoteModels"
              :loading="aiStore.isThinkLoading"
              class="flex w-full items-center justify-between px-4 py-3"
              @send="aiStore.sendMessage"
              @cancel="aiStore.cancelRequest"
              @select-model="handleSelectModel"
            />
          </template>
        </template>
      </div>
    </div>
  </div>
</template>

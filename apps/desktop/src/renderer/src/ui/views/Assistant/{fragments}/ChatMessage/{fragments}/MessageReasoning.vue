<script setup lang="ts">
import {computed} from "vue"

import BaseButton from "@/ui/base/BaseButton"
import BaseIcon from "@/ui/base/BaseIcon.vue"
import WaveText from "@/ui/common/(misc)/WaveText.vue"
import {cn} from "@/utils/ui/tailwindcss"
import {useMessageReasoning} from "../composables/useMessageReasoning"
import ChatMarkdown from "./ChatMarkdown"

const props = defineProps<{text: string; durationMs?: number; streaming?: boolean; collapsed?: boolean}>()

const {isOpen, liveSeconds, durationSeconds} = useMessageReasoning({
  streaming: () => props.streaming,
  collapsed: () => props.collapsed,
  durationMs: () => props.durationMs,
})

const chevronClass = computed(() => cn("size-3 transition-transform", {"rotate-90": isOpen.value}))
</script>

<template>
  <div class="border-base-300 rounded border-l-2 py-1 pl-3">
    <BaseButton variant="inline" size="xs" @click="isOpen = !isOpen">
      <BaseIcon name="chevron-right" :class="chevronClass" />
      <WaveText v-if="streaming" text="Thinking" />
      <span v-else>Thinking</span>
      <span v-if="streaming" class="text-base-content/40">· {{ liveSeconds }}s</span>
      <span v-else-if="durationSeconds !== null" class="text-base-content/40">· {{ durationSeconds }}s</span>
    </BaseButton>
    <ChatMarkdown v-if="isOpen" :text="text" class="text-base-content/50 mt-1 max-h-64 overflow-auto text-xs" />
  </div>
</template>

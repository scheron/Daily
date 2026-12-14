<script setup lang="ts">
import {computed} from "vue"

import {ASSISTANT_TASK_URL_PREFIX, OPEN_ASSISTANT_TASK_CHANNEL} from "@shared/constants/assistant"
import {isAssistantTaskId} from "@shared/utils/tasks/isAssistantTaskId"
import {renderChatMarkdown} from "./utils/renderChatMarkdown"

const props = defineProps<{text?: string; taskLinks?: boolean}>()

const rendered = computed(() => renderChatMarkdown(props.text ?? "", props.taskLinks))

function onTaskLink(event: MouseEvent) {
  if (!(event.target instanceof Element)) return
  const href = event.target.closest("a")?.getAttribute("href")
  if (!href?.startsWith(ASSISTANT_TASK_URL_PREFIX)) return

  event.preventDefault()
  const id = href.slice(ASSISTANT_TASK_URL_PREFIX.length)
  if (props.taskLinks && event.button !== 2 && isAssistantTaskId(id)) window.BridgeIPC.send(OPEN_ASSISTANT_TASK_CHANNEL, id)
}
</script>

<template>
  <div class="prose prose-sm chat-markdown" @click="onTaskLink" @auxclick="onTaskLink" v-html="rendered" />
</template>

<style>
@import "highlight.js/styles/github-dark.css";

.chat-markdown {
  word-wrap: break-word;
  overflow-wrap: anywhere;
  max-width: 100%;
}
.chat-markdown pre {
  border-radius: 0.375rem;
  padding: 0.5rem 0.75rem;
  overflow-x: auto;
  max-width: 100%;
}
.chat-markdown table {
  display: block;
  max-width: 100%;
  overflow-x: auto;
}
.chat-markdown code {
  font-size: 0.85em;
}
</style>

<script setup lang="ts">
import {computed} from "vue"

import BaseIcon from "@/ui/base/BaseIcon.vue"

import type {IconName} from "@/types/icons"

const props = defineProps<{name: string}>()

const iconName = computed(() => toIconName(props.name))

function toIconName(agentName: string): IconName {
  switch (agentName.trim().toLowerCase()) {
    case "claude code":
      return "claude-code"
    case "claude":
      return "claude"
    case "chatgpt":
      return "openai"
    case "codex":
      return "codex"
    case "antigravity":
    case "google antigravity":
    case "google antigravity remote":
      return "antigravity"
    case "qoder":
      return "qoder"
    default:
      return "ai"
  }
}
</script>

<template>
  <BaseIcon :name="iconName" />
</template>

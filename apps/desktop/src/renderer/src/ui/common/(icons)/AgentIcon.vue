<script setup lang="ts">
import {computed} from "vue"

import BaseIcon from "@/ui/base/BaseIcon.vue"
import {toAgentIconName} from "@/utils/ai/toAgentIconName"

const props = defineProps<{name: string}>()

const iconName = computed(() => toAgentIconName(props.name))
</script>

<template>
  <BaseIcon :name="iconName" />
</template>

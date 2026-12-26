<script setup lang="ts">
import {computed} from "vue"

import {useTaskRelationsStore} from "@/stores/task-relations"
import BaseIcon from "@/ui/base/BaseIcon.vue"
import {cn} from "@/utils/ui/tailwindcss"
import {toRelationChipLabel} from "./utils/toRelationChipLabel"

import type {TaskRelationChip} from "@/stores/task-relations"
import type {IconName} from "@/types/icons"
import type {Task} from "@daily/protocol"

const props = defineProps<{taskId: Task["id"]}>()

const taskRelationsStore = useTaskRelationsStore()

const chip = computed(() => taskRelationsStore.chipByTaskId.get(props.taskId) ?? null)
const label = computed(() => (chip.value ? toRelationChipLabel(chip.value) : ""))
const chipClass = computed(() =>
  cn("inline-flex items-center gap-1 text-xs whitespace-nowrap", [chip.value?.kind === "blocked-by" ? "text-warning" : "text-base-content/75"]),
)

function getIconName(kind: TaskRelationChip["kind"]): IconName {
  return ({"blocked-by": "alert-triangle", blocks: "ban", linked: "link"} satisfies Record<TaskRelationChip["kind"], IconName>)[kind]
}
</script>

<template>
  <span v-if="chip" v-tooltip="label" :aria-label="label" :class="chipClass">
    <BaseIcon :name="getIconName(chip.kind)" class="size-3.5" />
    <span class="font-semibold">{{ chip.count }}</span>
  </span>
</template>

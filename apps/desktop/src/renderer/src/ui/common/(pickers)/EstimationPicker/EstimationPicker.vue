<script setup lang="ts">
import BaseButton from "@/ui/base/BaseButton"
import BaseIcon from "@/ui/base/BaseIcon.vue"
import {useEstimationTime} from "./composables/useEstimationTime"
import TimePicker from "./{fragments}/TimePicker"

const presets = [
  {minutes: 15, label: "15m"},
  {minutes: 30, label: "30m"},
  {minutes: 60, label: "1h"},
  {minutes: 120, label: "2h"},
]

const props = defineProps<{
  /** Current time, in seconds */
  modelValue: number
}>()

const emit = defineEmits<{
  "update:modelValue": [value: number]
}>()

const {hours, minutes, addMinutes, subtractMinutes} = useEstimationTime(
  () => props.modelValue,
  (value) => emit("update:modelValue", value),
)
</script>

<template>
  <div class="flex w-64 flex-col gap-2" @click.stop>
    <div class="grid grid-cols-4 gap-1">
      <BaseButton v-for="preset in presets" :key="`add-${preset.minutes}`" variant="success-soft" size="xs" @click="addMinutes(preset.minutes)">
        <span class="font-mono">+{{ preset.label }}</span>
      </BaseButton>

      <BaseButton v-for="preset in presets" :key="`sub-${preset.minutes}`" variant="error-soft" size="xs" @click="subtractMinutes(preset.minutes)">
        <span class="font-mono">−{{ preset.label }}</span>
      </BaseButton>
    </div>

    <div class="flex items-center justify-center gap-3 px-3 py-2">
      <TimePicker v-model:time="hours" :max="23" label="Hours" />
      <BaseIcon name="stopwatch" class="text-base-content/60 size-5" />
      <TimePicker v-model:time="minutes" :max="59" label="Minutes" />
    </div>
  </div>
</template>

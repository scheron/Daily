<script setup lang="ts">
import {nextTick, useId, useTemplateRef} from "vue"
import {useEventListener} from "@vueuse/core"

import {getToday} from "@daily/std"

import BasePopup from "@/ui/base/BasePopup.vue"
import TaskCalendar from "@/ui/common/(calendars)/TaskCalendar"
import {usePlannedDateDraft} from "../composables/usePlannedDateDraft"
import {formatPlannedDate} from "../utils/date/formatPlannedDate"

import type {Day, ISODate, PlannedDateFilter} from "@daily/protocol"

const options: {kind: PlannedDateFilter["kind"]; label: string}[] = [
  {kind: "any", label: "Any date"},
  {kind: "date", label: "Date"},
  {kind: "range", label: "Range"},
  {kind: "undated", label: "Undated"},
]

const props = defineProps<{days: Day[]; popupTarget: HTMLElement}>()
const applied = defineModel<PlannedDateFilter>({required: true})

let anchor: HTMLElement | null = null

const popupRef = useTemplateRef("popup")
const calendarRef = useTemplateRef("calendar")

const id = useId()
const {mode, selectedDate, error, begin, pick, cancel} = usePlannedDateDraft(applied)

function getOptionLabel(kind: PlannedDateFilter["kind"], label: string) {
  return kind === applied.value.kind ? formatPlannedDate(applied.value) : label
}

function getPopupAttributes(kind: PlannedDateFilter["kind"]) {
  if (kind !== "date" && kind !== "range") return {}
  const expanded = mode.value === kind
  return {"aria-haspopup": "dialog" as const, "aria-expanded": expanded, ...(expanded ? {"aria-controls": id} : {})}
}

async function choose(kind: PlannedDateFilter["kind"], event: MouseEvent, show: () => void) {
  if (kind === "any" || kind === "undated") {
    popupRef.value?.hide()
    applied.value = {kind}
    return
  }

  if (mode.value === kind) {
    dismiss()
    return
  }
  anchor = event.currentTarget as HTMLElement
  begin(kind)
  show()
  await nextTick()
  const day = selectedDate.value ?? getToday()
  calendarRef.value?.querySelector<HTMLElement>(`[data-drop-day="${day}"]`)?.focus({preventScroll: true})
}

function pickDate(date: ISODate) {
  if (pick(date)) dismiss()
}

function dismiss() {
  popupRef.value?.hide()
  anchor?.focus({preventScroll: true})
}

function dismissDraft(): boolean {
  if (!mode.value) return false
  dismiss()
  return true
}

function onKeydown(event: KeyboardEvent) {
  if (event.key !== "Escape" || !mode.value || !props.popupTarget.parentElement?.contains(event.target as Node)) return
  event.preventDefault()
  event.stopPropagation()
  dismiss()
}

useEventListener(window, "keydown", onKeydown, {capture: true})

defineExpose({dismissDraft})
</script>

<template>
  <BasePopup
    ref="popup"
    :teleport-to="popupTarget"
    :outside-click-ignore="['[data-modal-backdrop]']"
    container-class="max-h-[calc(100dvh-1rem)] max-w-[calc(100vw-1rem)] rounded-xl"
    @close="cancel"
  >
    <template #trigger="{show}">
      <div class="flex flex-wrap items-center gap-0.5" role="group" aria-label="Planned date modes">
        <button
          v-for="{kind, label} in options"
          :key="kind"
          type="button"
          :aria-pressed="applied.kind === kind"
          v-bind="getPopupAttributes(kind)"
          class="border-base-300 bg-base-200 hover:bg-base-300 aria-pressed:border-accent/40 aria-pressed:bg-accent/15 focus-visible-accent min-h-6 shrink-0 cursor-pointer whitespace-nowrap rounded-md border px-1 text-[11px] font-medium outline-none"
          @click="choose(kind, $event, show)"
        >
          {{ getOptionLabel(kind, label) }}
        </button>
      </div>
    </template>

    <div :id="id" ref="calendar" role="dialog" aria-label="Choose planned date">
      <p v-if="error" class="text-error px-2 pt-1 text-xs" role="alert">{{ error }}</p>
      <TaskCalendar :days="days" :selected-date="selectedDate" @select-date="pickDate" />
    </div>
  </BasePopup>
</template>

<script setup lang="ts">
import {computed} from "vue"

import {toLocaleDateTime} from "@daily/std"

import {useSyncServerStore} from "@/stores/sync-server"
import BaseButton from "@/ui/base/BaseButton"
import BaseIcon from "@/ui/base/BaseIcon.vue"
import {cn} from "@/utils/ui/tailwindcss"
import {useWindowCountdown} from "../composables/useWindowCountdown"

const syncServerStore = useSyncServerStore()

const expiresAt = computed(() => syncServerStore.membership?.enrollmentWindow?.expiresAt ?? null)

const isWaiting = computed(() => expiresAt.value !== null)

const {countdownLabel, isWarning} = useWindowCountdown(expiresAt, syncServerStore.listMembership)

const countdownClass = computed(() =>
  cn("flex items-center gap-1.5 text-[13px] tabular-nums", isWarning.value ? "text-warning" : "text-base-content/50"),
)

async function onCancel() {
  try {
    await syncServerStore.closeEnrollmentWindow()
  } catch (error) {
    console.error("Failed to close the enrollment window:", error)
  }
}
</script>

<template>
  <div v-if="isWaiting" class="border-base-300 bg-base-200 -mx-6 mt-6 flex items-center justify-between gap-6 border-b border-t px-6 py-[13px]">
    <div class="flex min-w-0 flex-col gap-0.5">
      <p class="text-base-content text-sm font-medium">Waiting for the other Mac to ask</p>
      <p class="text-base-content/60 text-xs">
        On that Mac: <span class="text-base-content/85 font-medium">Settings → Sync → Connect</span>, then this server's address.
      </p>
    </div>
    <div class="flex shrink-0 items-center gap-2.5">
      <span v-tooltip="expiresAt ? toLocaleDateTime(expiresAt) : ''" :class="countdownClass">
        <BaseIcon name="spinner-arc" class="size-3.5 animate-spin" />
        {{ countdownLabel }} left
      </span>
      <BaseButton variant="ghost" @click="onCancel">Cancel</BaseButton>
    </div>
  </div>
</template>

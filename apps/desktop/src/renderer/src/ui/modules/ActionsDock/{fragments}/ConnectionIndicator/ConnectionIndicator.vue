<script setup lang="ts">
import {computed} from "vue"

import BaseAnimation from "@/ui/base/BaseAnimation.vue"
import BaseButton from "@/ui/base/BaseButton"
import BaseIcon from "@/ui/base/BaseIcon.vue"
import {cn} from "@/utils/ui/tailwindcss"
import {useConnectionIndicator} from "./composables/useConnectionIndicator"

const props = defineProps<{compact?: boolean}>()

const labelClass = computed(() => cn({"sr-only": props.compact}))

const {connectionState, settledLabel, serverSyncError, isRetrying, onRetry} = useConnectionIndicator()
</script>

<template>
  <BaseAnimation name="fade" :duration="200">
    <div v-if="connectionState" class="flex h-full items-center gap-0.5">
      <span v-if="connectionState === 'connecting'" class="text-base-content/60 flex items-center gap-1.5 whitespace-nowrap px-2 text-xs font-medium">
        <BaseIcon name="spinner-arc" class="size-3.5 animate-spin" />
        <span :class="labelClass">Connecting…</span>
      </span>

      <template v-else-if="connectionState === 'reconnecting'">
        <span v-if="!compact" class="text-warning flex items-center gap-1.5 whitespace-nowrap pl-2 pr-0.5 text-xs font-medium">
          <BaseIcon name="spinner-arc" class="size-3.5 animate-spin" />
          Reconnecting…
        </span>
        <BaseButton
          variant="warning-ghost"
          icon="refresh"
          size="sm"
          tooltip="Try again"
          aria-label="Retry connection"
          :loading="isRetrying"
          @click="onRetry"
        />
      </template>

      <template v-else-if="connectionState === 'sync-error'">
        <span v-if="!compact" class="text-error flex items-center gap-1.5 whitespace-nowrap pl-2 pr-0.5 text-xs font-medium">
          <BaseIcon name="alert-circle" class="size-3.5" />
          Sync error
        </span>
        <BaseButton
          variant="error-ghost"
          icon="refresh"
          size="sm"
          :tooltip="serverSyncError ?? 'Try again'"
          aria-label="Retry sync"
          :loading="isRetrying"
          @click="onRetry"
        />
      </template>

      <span v-else class="text-success flex items-center gap-1.5 whitespace-nowrap px-2 text-xs font-medium">
        <BaseIcon name="check" class="size-3.5" />
        <span :class="labelClass">{{ settledLabel }}</span>
      </span>

      <div v-if="!compact" class="bg-base-300 h-4.5 mx-0.5 w-px" />
    </div>
  </BaseAnimation>
</template>

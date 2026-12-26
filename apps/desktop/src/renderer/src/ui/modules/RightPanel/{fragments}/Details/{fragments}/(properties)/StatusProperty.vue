<script setup lang="ts">
import {computed} from "vue"

import BaseIcon from "@/ui/base/BaseIcon.vue"
import BasePopup from "@/ui/base/BasePopup.vue"
import StatusCombobox from "@/ui/common/(comboboxes)/StatusCombobox.vue"
import {cn} from "@/utils/ui/tailwindcss"
import {useStatusProperty} from "../../composables/useStatusProperty"
import PropertyCell from "../PropertyCell.vue"

import type {Task} from "@daily/protocol"

const props = defineProps<{task: Task}>()

const {options, activeStatus, active, selectStatus} = useStatusProperty(() => props.task.status)

const iconClass = computed(() => cn("size-4", active.value.titleClass))
</script>

<template>
  <BasePopup position="start">
    <template #trigger="{toggle}">
      <PropertyCell :label="active.label" @click="toggle">
        <template #icon>
          <BaseIcon :name="active.icon" :class="iconClass" />
        </template>
      </PropertyCell>
    </template>

    <template #default="{hide}">
      <StatusCombobox :options="options" :status="activeStatus" @update="selectStatus" @close="hide" />
    </template>
  </BasePopup>
</template>

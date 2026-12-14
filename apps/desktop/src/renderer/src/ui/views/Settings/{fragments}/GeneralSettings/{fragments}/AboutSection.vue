<script setup lang="ts">
import {computed} from "vue"

import {useUpdateStore} from "@/stores/update"
import SettingRow from "@/ui/views/Settings/{fragments}/SettingRow.vue"

const SOURCE_URL = "https://github.com/scheron/Daily"

const updateStore = useUpdateStore()

const version = computed(() => updateStore.state.currentVersion || "—")

function openSource() {
  void window.BridgeIPC["shell:open-external"](SOURCE_URL)
}
</script>

<template>
  <div>
    <SettingRow title="Source" description="Code, issues and releases.">
      <a
        class="text-base-content/60 hover:text-accent text-xs underline-offset-2 hover:underline"
        :href="SOURCE_URL"
        rel="noopener noreferrer"
        @click.prevent="openSource"
      >
        github.com/scheron/Daily
      </a>
    </SettingRow>

    <SettingRow title="Version">
      <span class="text-base-content/60 text-xs tabular-nums">{{ version }}</span>
    </SettingRow>

    <SettingRow title="License">
      <span class="text-base-content/60 text-xs">MIT</span>
    </SettingRow>
  </div>
</template>

<script setup lang="ts">
import BaseButton from "@/ui/base/BaseButton"
import BaseIcon from "@/ui/base/BaseIcon.vue"
import {useWhatsNewBanner} from "./composables/useWhatsNewBanner"
import WhatsNewMedia from "./{fragments}/WhatsNewMedia"

const {release, canShow, dismiss, openRelease} = useWhatsNewBanner()
</script>

<template>
  <Teleport to="body">
    <section
      v-if="canShow && release"
      aria-labelledby="whats-new-title"
      class="border-base-300 bg-base-100/90 fixed bottom-4 right-4 z-50 flex max-h-[calc(100dvh-2rem)] w-96 max-w-[calc(100dvw-2rem)] flex-col gap-3 overflow-y-auto rounded-2xl border px-4 py-3 shadow-2xl"
    >
      <header class="flex shrink-0 items-center justify-between gap-2">
        <div class="flex min-w-0 items-center gap-2">
          <BaseIcon name="sparkles" class="text-accent size-4 shrink-0" />
          <h2 id="whats-new-title" class="text-sm font-semibold">What's new in Daily {{ release.version }}</h2>
        </div>

        <BaseButton type="button" variant="ghost-muted" icon="x-mark" size="xs" aria-label="Dismiss What's New" tooltip="Dismiss" @click="dismiss" />
      </header>

      <ul class="text-base-content/70 wrap-break-word shrink-0 list-disc space-y-1 pl-5 text-sm leading-snug">
        <li v-for="highlight in release.highlights" :key="highlight">{{ highlight }}</li>
      </ul>

      <WhatsNewMedia v-if="release.media.length" :media="release.media" />

      <BaseButton type="button" variant="secondary" size="sm" class="shrink-0 self-end" @click="openRelease">
        Learn more
        <BaseIcon name="external-link" class="size-3" />
      </BaseButton>
    </section>
  </Teleport>
</template>

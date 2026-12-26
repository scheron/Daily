import {computed, onBeforeUnmount, ref, toValue, watch} from "vue"
import {useDocumentVisibility, usePreferredReducedMotion} from "@vueuse/core"

import {RELEASE_IMAGE_EXTENSION_REGEX} from "@/constants/regex"

import type {WhatsNewMedia} from "@shared/types/update"
import type {MaybeRefOrGetter} from "vue"

type PausableMedia = {pause(): void}

export function useWhatsNewMedia(media: MaybeRefOrGetter<WhatsNewMedia[]>, videoRef?: MaybeRefOrGetter<PausableMedia | null>) {
  const index = ref(0)
  const imagePlayback = ref<boolean | null>(null)
  const hasError = ref(false)

  const reducedMotion = usePreferredReducedMotion()
  const visibility = useDocumentVisibility()

  const activeIndex = computed(() => Math.min(index.value, toValue(media).length - 1))
  const active = computed(() => toValue(media)[activeIndex.value])
  const label = computed(() => active.value?.label || "Release preview")
  const isVideo = computed(() => active.value?.kind === "video")
  const isImagePlaying = computed(() => imagePlayback.value ?? reducedMotion.value !== "reduce")
  const hasImagePlaybackControl = computed(() => {
    const item = active.value
    if (!item || item.kind === "video" || hasError.value) return false
    if (item.kind === "gif") return true
    return !RELEASE_IMAGE_EXTENSION_REGEX.test(URL.parse(item.url)?.pathname ?? "")
  })
  const imagePlaybackLabel = computed(() => (isImagePlaying.value ? "Pause preview" : "Play preview"))

  function changePreview(step: number) {
    const count = toValue(media).length
    if (!count) return
    index.value = (activeIndex.value + step + count) % count
  }

  function toggleImagePlayback() {
    imagePlayback.value = !isImagePlaying.value
  }

  function pauseVideo() {
    toValue(videoRef)?.pause()
  }

  function handleError() {
    pauseVideo()
    hasError.value = true
  }

  watch(
    active,
    () => {
      pauseVideo()
      imagePlayback.value = null
      hasError.value = false
    },
    {flush: "sync"},
  )

  watch(reducedMotion, () => {
    imagePlayback.value = null
  })

  onBeforeUnmount(pauseVideo)

  return {
    activeIndex,
    active,
    label,
    isVideo,
    isImagePlaying,
    hasImagePlaybackControl,
    imagePlaybackLabel,
    hasError,
    visibility,
    changePreview,
    toggleImagePlayback,
    handleError,
  }
}

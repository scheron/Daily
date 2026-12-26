import {computed, onMounted, onUnmounted, ref, toValue, watch} from "vue"

import type {MaybeRefOrGetter} from "vue"

type MessageReasoningOptions = {
  streaming?: MaybeRefOrGetter<boolean | undefined>
  collapsed?: MaybeRefOrGetter<boolean | undefined>
  durationMs?: MaybeRefOrGetter<number | undefined>
}

export function useMessageReasoning(options: MessageReasoningOptions = {}) {
  let timer: ReturnType<typeof setInterval> | null = null
  const startedAt = Date.now()

  const isOpen = ref(Boolean(toValue(options.streaming)) && !toValue(options.collapsed))
  const liveSeconds = ref(0)

  const durationSeconds = computed<number | null>(() => {
    const ms = toValue(options.durationMs)
    return ms ? Math.round(ms / 1000) : null
  })

  function startTimer() {
    if (timer) return
    timer = setInterval(() => {
      liveSeconds.value = Math.floor((Date.now() - startedAt) / 1000)
    }, 1000)
  }

  function stopTimer() {
    if (!timer) return
    clearInterval(timer)
    timer = null
  }

  watch(
    () => Boolean(toValue(options.streaming)),
    (isStreaming, wasStreaming) => {
      if (isStreaming) startTimer()
      else stopTimer()
      if (wasStreaming && !isStreaming) isOpen.value = false
    },
  )

  watch(
    () => Boolean(toValue(options.collapsed)),
    (isCollapsed) => {
      if (isCollapsed) isOpen.value = false
    },
  )

  onMounted(() => {
    if (toValue(options.streaming)) startTimer()
  })

  onUnmounted(stopTimer)

  return {isOpen, liveSeconds, durationSeconds}
}

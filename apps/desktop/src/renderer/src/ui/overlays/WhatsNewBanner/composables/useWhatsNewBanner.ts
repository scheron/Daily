import {computed, onMounted, onScopeDispose, ref, watch} from "vue"
import {useDocumentVisibility, useMutationObserver} from "@vueuse/core"

import {useBaseModal} from "@/composables/useBaseModal"
import {useUpdateStore} from "@/stores/update"
import {useWhatsNewRelease} from "./useWhatsNewRelease"

export function useWhatsNewBanner() {
  const updateStore = useUpdateStore()

  const presentation = ref<"pending" | "recording" | "interrupted" | "shown">("pending")
  const nativeWindowVisible = ref<boolean | null>(null)
  const hasBlockingElement = ref(false)

  const release = useWhatsNewRelease()
  const documentVisibility = useDocumentVisibility()
  const {stack: modals} = useBaseModal()

  const body = computed(() => (release.value ? document.body : null))
  const canShow = computed(() => {
    return (
      !!release.value &&
      presentation.value !== "interrupted" &&
      nativeWindowVisible.value === true &&
      documentVisibility.value === "visible" &&
      !hasBlockingElement.value &&
      !modals.value.length &&
      !updateStore.isPanelVisible
    )
  })

  const stopVisibilityListener = window.BridgeIPC["window:on-visibility-changed"]((visible) => {
    nativeWindowVisible.value = visible
  })

  function refreshBlockingElement() {
    hasBlockingElement.value = Boolean(document.querySelector("dialog[open]"))
  }

  async function markShown() {
    if (presentation.value !== "pending" || !canShow.value || !release.value) return

    presentation.value = "recording"
    try {
      const recorded = await window.BridgeIPC["whats-new:mark-shown"](release.value.version)
      if (recorded && !canShow.value) release.value = null
      presentation.value = recorded ? "shown" : "pending"
    } catch (error) {
      presentation.value = "pending"
      console.error("Failed to record the What's New card as shown:", error)
    }
  }

  function dismiss() {
    void markShown()
    release.value = null
  }

  function openRelease() {
    if (!release.value) return
    void markShown()
    void window.BridgeIPC["shell:open-external"](release.value.releaseUrl)
  }

  useMutationObserver(body, refreshBlockingElement, {attributes: true, attributeFilter: ["open"], childList: true, subtree: true})

  watch(release, (notes) => {
    if (notes) refreshBlockingElement()
  })

  watch(
    canShow,
    (visible, _, onCleanup) => {
      if (!visible) {
        if (presentation.value === "shown") release.value = null
        if (presentation.value === "recording") presentation.value = "interrupted"
        return
      }

      let frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => void markShown())
      })
      onCleanup(() => cancelAnimationFrame(frame))
    },
    {flush: "post"},
  )

  onMounted(async () => {
    try {
      const visible = await window.BridgeIPC["window:is-visible"]()
      nativeWindowVisible.value ??= visible
    } catch (error) {
      console.error("Failed to read window visibility for What's New:", error)
    }
  })

  onScopeDispose(stopVisibilityListener)

  return {
    release,
    canShow,
    dismiss,
    openRelease,
  }
}

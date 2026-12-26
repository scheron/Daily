import {computed, ref, watch} from "vue"
import {useTimeoutFn} from "@vueuse/core"
import {storeToRefs} from "pinia"

import {useStorageStore} from "@/stores/storage"
import {useSyncServerStore} from "@/stores/sync-server"

type ConnectionState = "connecting" | "reconnecting" | "sync-error" | "settled" | null
type SettledLabel = "Connected" | "Reconnected" | null

export function useConnectionIndicator() {
  const storageStore = useStorageStore()
  const syncServerStore = useSyncServerStore()

  const {provider, status, serverSyncError} = storeToRefs(storageStore)
  const {connection} = storeToRefs(syncServerStore)

  const settledLabel = ref<SettledLabel>(null)
  const isRetrying = ref(false)

  const connectionState = computed<ConnectionState>(() => {
    if (provider.value !== "server") return null
    if (connection.value === "connecting") return "connecting"
    if (connection.value === "unreachable") return "reconnecting"
    if (status.value === "error") return "sync-error"
    return settledLabel.value ? "settled" : null
  })

  const {start: startSettledTimeout, stop: stopSettledTimeout} = useTimeoutFn(() => (settledLabel.value = null), 2500, {immediate: false})

  async function onRetry() {
    isRetrying.value = true
    try {
      await syncServerStore.retry()
    } catch (error) {
      console.error("Failed to retry the Daily Sync Server:", error)
    } finally {
      isRetrying.value = false
    }
  }

  watch(connection, (nextConnection, prevConnection) => {
    stopSettledTimeout()
    settledLabel.value = nextConnection === "connected" ? (prevConnection === "unreachable" ? "Reconnected" : "Connected") : null
    if (settledLabel.value) startSettledTimeout()
  })

  return {
    connectionState,
    settledLabel,
    serverSyncError,
    isRetrying,
    onRetry,
  }
}

import {computed, ref, toValue} from "vue"
import {storeToRefs} from "pinia"

import {useStorageStore} from "@/stores/storage"
import {useSyncServerStore} from "@/stores/sync-server"

import type {ServerBindingView} from "@daily/protocol"
import type {MaybeRefOrGetter} from "vue"
import type {PillTone} from "../types"

export function useServerHero(binding: MaybeRefOrGetter<ServerBindingView>) {
  const storageStore = useStorageStore()
  const syncServerStore = useSyncServerStore()
  const {status, serverSyncError} = storeToRefs(storageStore)
  const {isRevoked, isReachable, mismatch} = storeToRefs(syncServerStore)

  const isDisconnecting = ref(false)
  const isRetrying = ref(false)

  const statusTone = computed<PillTone>(() => {
    if (isRevoked.value) return "error"
    if (!isReachable.value) return "warn"
    if (status.value === "error") return "error"
    return status.value === "inactive" ? "idle" : "ok"
  })

  const statusLabel = computed(() => {
    if (isRevoked.value) return "Access revoked"
    if (!isReachable.value) return "Reconnecting…"
    if (status.value === "error") return "Sync error"
    return "Connected"
  })

  const isStatusBusy = computed(() => status.value === "syncing" || !isReachable.value)

  const roleLabel = computed(() => {
    const current = toValue(binding)
    if (current.role === "parent") return "This Mac owns it"
    if (current.role === "child" && current.approvedBy) return `Approved by ${current.approvedBy}`
    return null
  })

  const mismatchMessage = computed(() => {
    const current = mismatch.value
    if (!current) return null

    if (current.serverProtocol < current.appProtocol) {
      return `This Mac speaks sync protocol ${current.appProtocol}, but the server still speaks protocol ${current.serverProtocol}. Run "daily-server upgrade" on the server to bring it up to date — edits made here stay on this Mac and go up once the two sides agree.`
    }

    return `The server has moved to sync protocol ${current.serverProtocol}, but this Mac still speaks protocol ${current.appProtocol}. Update Daily on this Mac to sync again — edits made here stay on this Mac and go up once the two sides agree.`
  })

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

  async function onDisconnect() {
    isDisconnecting.value = true
    try {
      await syncServerStore.disconnect()
    } finally {
      isDisconnecting.value = false
    }
  }

  return {
    status,
    serverSyncError,
    isRevoked,
    isReachable,
    mismatch,
    isDisconnecting,
    isRetrying,
    statusTone,
    statusLabel,
    isStatusBusy,
    roleLabel,
    mismatchMessage,
    onRetry,
    onDisconnect,
  }
}

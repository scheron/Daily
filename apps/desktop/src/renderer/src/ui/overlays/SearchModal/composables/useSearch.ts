import {computed, ref, shallowRef, toValue, watch} from "vue"
import {tryOnScopeDispose, useTimeoutFn} from "@vueuse/core"

import {Storage} from "@/api"
import {useStorageChangesStore} from "@/stores/storage-changes"

import type {TaskSearchPage, TaskSearchRequest} from "@daily/protocol"
import type {MaybeRefOrGetter} from "vue"
import type {SearchFilters} from "../types"

export function useSearch(filters: MaybeRefOrGetter<SearchFilters | null>) {
  type SearchSnapshot = {request: TaskSearchRequest; page: TaskSearchPage | null; status: "loading" | "ready" | "error"}

  let disposed = false

  const storageChanges = useStorageChangesStore()

  const query = ref("")
  const snapshot = shallowRef<SearchSnapshot | null>(null)

  const criteria = computed<TaskSearchRequest | null>(() => {
    const committedQuery = query.value.trim()
    const committedFilters = toValue(filters)
    return committedQuery || committedFilters ? {...committedFilters, query: committedQuery} : null
  })
  const current = computed(() => (snapshot.value?.request === criteria.value ? snapshot.value : null))
  const hasCriteria = computed(() => criteria.value !== null)
  const items = computed(() => current.value?.page?.items ?? [])
  const total = computed(() => current.value?.page?.total ?? 0)
  const isSearching = computed(() => hasCriteria.value && (!current.value || current.value.status === "loading"))
  const isError = computed(() => current.value?.status === "error")

  const {start: debounceSearch, stop: cancelDebounce, isPending: isDebouncing} = useTimeoutFn(search, 300, {immediate: false})

  async function search(request: TaskSearchRequest, previous: TaskSearchPage | null = null) {
    if (disposed || request !== criteria.value) return
    const pending: SearchSnapshot = {request, page: previous, status: "loading"}
    snapshot.value = pending
    try {
      const page = await Storage.searchTaskPage({
        ...request,
        offset: previous?.items.length ?? 0,
        limit: 30,
        ...(previous && {revision: previous.revision}),
      })
      if (disposed || request !== criteria.value || snapshot.value !== pending) return
      const items = previous?.revision === page.revision ? [...previous.items, ...page.items] : page.items
      snapshot.value = {request, page: {...page, items}, status: "ready"}
    } catch (error) {
      if (disposed || request !== criteria.value || snapshot.value !== pending) return
      console.error("Search failed:", error)
      snapshot.value = {request, page: previous, status: "error"}
    }
  }

  function loadMore() {
    const result = current.value
    if (result?.page && !isSearching.value && items.value.length < total.value) void search(result.request, result.page)
  }

  watch(
    criteria,
    (request, previous) => {
      cancelDebounce()
      if (!request) return
      if (request.query && request.query !== previous?.query) debounceSearch(request)
      else void search(request)
    },
    {flush: "sync", immediate: true},
  )
  const {off} = storageChanges.onStorageDataChanged(({tasks, branches, milestones, tags}) => {
    const request = criteria.value
    if (request && !isDebouncing.value && (tasks || branches || milestones || tags)) void search(request)
  })
  tryOnScopeDispose(() => {
    disposed = true
    off()
  })

  return {query, items, total, isSearching, isError, hasCriteria, loadMore}
}

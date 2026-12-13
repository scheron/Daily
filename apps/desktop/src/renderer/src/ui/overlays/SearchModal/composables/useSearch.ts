import {computed, ref, shallowRef, toValue, watch} from "vue"
import {tryOnScopeDispose, useTimeoutFn} from "@vueuse/core"

import {Storage} from "@/api"
import {useStorageChangesStore} from "@/stores/storage-changes"

import type {TaskSearchPage, TaskSearchRequest} from "@daily/protocol"
import type {MaybeRefOrGetter} from "vue"
import type {SearchFilters} from "../types"

export function useSearch(filters: MaybeRefOrGetter<SearchFilters | null>) {
  type RequestState = symbol | "error" | null
  type SearchSnapshot = {request: TaskSearchRequest; page: TaskSearchPage | null; pageRequest: RequestState; refreshRequest: RequestState}

  let disposed = false

  const storageChanges = useStorageChangesStore()

  const query = ref("")
  const byId = ref(false)
  const snapshot = shallowRef<SearchSnapshot | null>(null)

  const criteria = computed<TaskSearchRequest | null>(() => {
    const committedQuery = query.value.trim()
    if (byId.value && !committedQuery) return null
    const committedFilters = toValue(filters)
    return committedQuery || committedFilters ? {...committedFilters, query: committedQuery, ...(byId.value && {mode: "id"})} : null
  })
  const current = computed(() => (snapshot.value?.request === criteria.value ? snapshot.value : null))
  const hasCriteria = computed(() => criteria.value !== null)
  const items = computed(() => current.value?.page?.items ?? [])
  const total = computed(() => current.value?.page?.total ?? 0)
  const isSearching = computed(
    () => hasCriteria.value && (!current.value || typeof current.value.pageRequest === "symbol" || typeof current.value.refreshRequest === "symbol"),
  )
  const hasPageError = computed(() => current.value?.pageRequest === "error")
  const hasRefreshError = computed(() => current.value?.refreshRequest === "error")

  const {start: debounceSearch, stop: cancelDebounce, isPending: isDebouncing} = useTimeoutFn(search, 300, {immediate: false})

  async function search(request: TaskSearchRequest, mode: "start" | "refresh" | "more" = "start") {
    if (disposed || request !== criteria.value) return
    const result = current.value ?? {request, page: null, pageRequest: null, refreshRequest: null}
    const previous = result.page
    const slot = mode === "refresh" ? "refreshRequest" : "pageRequest"
    const pending = Symbol()
    snapshot.value = {...result, [slot]: pending}
    try {
      const page = await Storage.searchTaskPage({
        ...request,
        offset: mode === "more" ? (previous?.items.length ?? 0) : 0,
        limit: 30,
        ...(previous && {revision: previous.revision}),
      })
      const active = current.value
      if (disposed || active?.[slot] !== pending) return

      if (mode === "refresh") {
        snapshot.value =
          active.page?.revision === page.revision ? {...active, refreshRequest: null} : {...active, page, pageRequest: null, refreshRequest: null}
      } else {
        const nextPage = mode === "more" && previous?.revision === page.revision ? {...page, items: [...previous.items, ...page.items]} : page
        snapshot.value = {...active, page: nextPage, pageRequest: null}
      }
    } catch (error) {
      const active = current.value
      if (disposed || active?.[slot] !== pending) return
      console.error("Search failed:", error)
      snapshot.value = {...active, [slot]: "error"}
    }
  }

  function loadMore() {
    const result = current.value
    if (result?.page && !isSearching.value && items.value.length < total.value) void search(result.request, "more")
  }

  function retryRefresh() {
    const result = current.value
    if (result?.refreshRequest === "error") void search(result.request, "refresh")
  }

  watch(
    [criteria, byId],
    ([request, isIdMode], [previous, wasIdMode]) => {
      cancelDebounce()
      if (!request) return
      if (request.query && request.query !== previous?.query && isIdMode === wasIdMode) debounceSearch(request)
      else void search(request)
    },
    {immediate: true},
  )
  const {off} = storageChanges.onStorageDataChanged(({tasks, branches, milestones, tags}) => {
    const result = current.value
    if (result && !isDebouncing.value && (tasks || branches || milestones || tags)) void search(result.request, result.page ? "refresh" : "start")
  })
  tryOnScopeDispose(() => {
    disposed = true
    off()
  })

  return {query, byId, items, total, isSearching, hasPageError, hasRefreshError, hasCriteria, loadMore, retryRefresh}
}

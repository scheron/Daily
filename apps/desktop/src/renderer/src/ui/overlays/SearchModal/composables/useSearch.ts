import {computed, ref, shallowRef, toValue, watch} from "vue"

import {Storage} from "@/api"

import type {TaskSearchRequest, TaskSearchResult} from "@daily/protocol"
import type {MaybeRefOrGetter} from "vue"
import type {SearchFilters} from "../types"

export function useSearch(filters: MaybeRefOrGetter<SearchFilters | null>) {
  let currentRequest: AbortController | null = null
  let revision: string | null = null

  const query = ref("")
  const items = shallowRef<TaskSearchResult[]>([])
  const total = ref(0)
  const isSearching = ref(false)
  const isError = ref(false)

  const criteria = computed<TaskSearchRequest | null>(() => {
    const committedQuery = query.value.trim()
    const committedFilters = toValue(filters)
    return committedQuery || committedFilters ? {...committedFilters, query: committedQuery} : null
  })

  async function search(request: TaskSearchRequest, signal: AbortSignal, offset: number) {
    isSearching.value = true
    isError.value = false
    try {
      const page = await Storage.searchTaskPage({...request, offset, limit: 30, ...(revision !== null && {revision})})
      if (signal.aborted) return
      items.value = offset && page.revision === revision ? [...items.value, ...page.items] : page.items
      total.value = page.total
      revision = page.revision
    } catch (error) {
      if (signal.aborted) return
      console.error("Search failed:", error)
      isError.value = true
    } finally {
      if (!signal.aborted) isSearching.value = false
    }
  }

  function loadMore() {
    if (criteria.value && currentRequest && !isSearching.value && items.value.length < total.value) {
      void search(criteria.value, currentRequest.signal, items.value.length)
    }
  }

  watch(
    criteria,
    (request, previous, onCleanup) => {
      items.value = []
      total.value = 0
      isError.value = false
      isSearching.value = Boolean(request)
      currentRequest = null
      revision = null
      if (!request) return

      const controller = new AbortController()
      currentRequest = controller
      onCleanup(() => controller.abort())
      if (!request.query || request.query === previous?.query) {
        void search(request, controller.signal, 0)
        return
      }

      const timer = setTimeout(() => void search(request, controller.signal, 0), 300)
      onCleanup(() => clearTimeout(timer))
    },
    {flush: "sync", immediate: true},
  )

  return {query, items, total, isSearching, isError, hasCriteria: computed(() => criteria.value !== null), loadMore}
}

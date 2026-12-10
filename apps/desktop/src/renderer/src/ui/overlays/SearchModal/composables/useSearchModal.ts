import {useBaseModal} from "@/composables/useBaseModal"
import {SEARCH_MODAL_ID} from "../constants"
import SearchModal from "../SearchModal.vue"

export function useSearchModal() {
  const {show, hide, isOpen} = useBaseModal(SEARCH_MODAL_ID)

  function toggle() {
    if (isOpen.value) hide()
    else show(SearchModal, {onClose: hide})
  }

  return {toggle}
}

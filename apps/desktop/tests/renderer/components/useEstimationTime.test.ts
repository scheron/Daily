import {ref} from "vue"
import {describe, expect, it, vi} from "vitest"

import {useEstimationTime} from "@/ui/common/(pickers)/EstimationPicker/composables/useEstimationTime"

describe("useEstimationTime", () => {
  it("splits logged seconds into hours and minutes reactively without emitting updates", () => {
    const seconds = ref(50)
    const onUpdate = vi.fn()
    const {hours, minutes} = useEstimationTime(seconds, onUpdate)

    expect(hours.value).toBe(0)
    expect(minutes.value).toBe(0)

    seconds.value = 61
    expect(hours.value).toBe(0)
    expect(minutes.value).toBe(1)

    seconds.value = 3725
    expect(hours.value).toBe(1)
    expect(minutes.value).toBe(2)
    expect(onUpdate).not.toHaveBeenCalled()
  })

  it("preserves sub-minute seconds on edits, suppresses no-op edits, and clears to zero at the floor", () => {
    const seconds = ref(61)
    const onUpdate = vi.fn((next: number) => {
      seconds.value = next
    })
    const {hours, minutes} = useEstimationTime(seconds, onUpdate)

    minutes.value = 1
    expect(onUpdate).not.toHaveBeenCalled()

    minutes.value = 2
    expect(onUpdate).toHaveBeenLastCalledWith(121)

    hours.value = 1
    expect(onUpdate).toHaveBeenLastCalledWith(3721)

    hours.value = 0
    expect(onUpdate).toHaveBeenLastCalledWith(121)

    minutes.value = 0
    expect(onUpdate).toHaveBeenLastCalledWith(0)
    expect(onUpdate).toHaveBeenCalledTimes(4)
  })

  it("adds minutes directly and clamps subtracted minutes at zero", () => {
    const seconds = ref(65)
    const onUpdate = vi.fn((next: number) => {
      seconds.value = next
    })
    const {addMinutes, subtractMinutes} = useEstimationTime(seconds, onUpdate)

    addMinutes(15)
    expect(onUpdate).toHaveBeenLastCalledWith(965)

    subtractMinutes(10)
    expect(onUpdate).toHaveBeenLastCalledWith(365)

    subtractMinutes(30)
    expect(onUpdate).toHaveBeenLastCalledWith(0)
  })
})

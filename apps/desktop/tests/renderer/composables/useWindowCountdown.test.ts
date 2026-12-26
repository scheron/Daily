// @vitest-environment happy-dom
import {defineComponent, h, ref} from "vue"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"

import {useWindowCountdown} from "@/ui/views/Settings/{fragments}/SyncSettings/{fragments}/ServerDetails/composables/useWindowCountdown"
import {mount} from "@vue/test-utils"

describe("useWindowCountdown", () => {
  let unmount: (() => void) | null = null

  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    unmount?.()
    unmount = null
    vi.useRealTimers()
  })

  function mountCountdown(initialExpiresAt: string | null, onExpired = vi.fn().mockResolvedValue(undefined)) {
    const expiresAt = ref<string | null>(initialExpiresAt)
    let state!: ReturnType<typeof useWindowCountdown>

    const wrapper = mount(
      defineComponent({
        setup() {
          state = useWindowCountdown(expiresAt, onExpired)
          return () => h("div")
        },
      }),
    )
    unmount = () => wrapper.unmount()

    return {
      ...state,
      expiresAt,
      onExpired,
      unmount: () => {
        wrapper.unmount()
        unmount = null
      },
    }
  }

  it("rounds remaining time up to the next second as it ticks down", async () => {
    const now = Date.now()
    const {countdownLabel, isExpired} = mountCountdown(new Date(now + 299_500).toISOString())

    expect(countdownLabel.value).toBe("5:00")
    expect(isExpired.value).toBe(false)

    await vi.advanceTimersByTimeAsync(1_000)
    expect(countdownLabel.value).toBe("4:59")

    await vi.advanceTimersByTimeAsync(298_000)
    expect(countdownLabel.value).toBe("0:01")
    expect(isExpired.value).toBe(false)
  })

  it("marks the countdown as warning at 60 seconds left inclusive", async () => {
    const now = Date.now()
    const {isWarning} = mountCountdown(new Date(now + 61_000).toISOString())

    expect(isWarning.value).toBe(false)

    await vi.advanceTimersByTimeAsync(1_000)
    expect(isWarning.value).toBe(true)
  })

  it("triggers onExpired at zero, retries each second while the window stays open, and stops once cleared", async () => {
    const now = Date.now()
    const expiresAt = new Date(now + 2_000).toISOString()
    let calls = 0
    const onExpired = vi.fn(async () => {
      calls += 1
      if (calls >= 2) countdown.expiresAt.value = null
    })

    const countdown = mountCountdown(expiresAt, onExpired)
    expect(countdown.isExpired.value).toBe(false)

    await vi.advanceTimersByTimeAsync(2_000)
    expect(onExpired).toHaveBeenCalledTimes(1)
    expect(countdown.isExpired.value).toBe(true)
    expect(countdown.countdownLabel.value).toBe("0:00")

    await vi.advanceTimersByTimeAsync(1_000)
    expect(onExpired).toHaveBeenCalledTimes(2)
    expect(countdown.isExpired.value).toBe(false)

    await vi.advanceTimersByTimeAsync(10_000)
    expect(onExpired).toHaveBeenCalledTimes(2)
  })

  it("stops ticking after unmount so onExpired is never called", async () => {
    const now = Date.now()
    const onExpired = vi.fn().mockResolvedValue(undefined)
    const countdown = mountCountdown(new Date(now + 2_000).toISOString(), onExpired)

    countdown.unmount()

    await vi.advanceTimersByTimeAsync(10_000)
    expect(onExpired).not.toHaveBeenCalled()
  })
})

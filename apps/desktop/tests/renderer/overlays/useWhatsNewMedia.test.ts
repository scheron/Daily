import {defineComponent, h, ref} from "vue"
import {afterEach, expect, it, vi} from "vitest"

import {useWhatsNewMedia} from "@/ui/overlays/WhatsNewBanner/{fragments}/WhatsNewMedia/composables/useWhatsNewMedia"
import {mount} from "@vue/test-utils"

import type {WhatsNewMedia} from "@shared/types/update"

afterEach(() => {
  vi.restoreAllMocks()
})

it("keeps reduced-motion images static until the user starts them", () => {
  const attachment = makeMedia({kind: "image", url: "https://github.com/user-attachments/assets/attachment-id"})
  vi.spyOn(window, "matchMedia").mockImplementation((query) => {
    const list = new EventTarget() as MediaQueryList
    return Object.assign(list, {media: query, matches: query === "(prefers-reduced-motion: reduce)"})
  })
  const {host} = mountMediaVM([attachment])

  try {
    expect(host.vm.isImagePlaying).toBe(false)
    expect(host.vm.hasImagePlaybackControl).toBe(true)
    expect(host.vm.imagePlaybackLabel).toBe("Play preview")
    expect(host.vm.label).toBe("Picker preview")

    host.vm.toggleImagePlayback()
    expect(host.vm.isImagePlaying).toBe(true)
    expect(host.vm.imagePlaybackLabel).toBe("Pause preview")

    host.vm.toggleImagePlayback()
    expect(host.vm.isImagePlaying).toBe(false)
    expect(host.vm.imagePlaybackLabel).toBe("Play preview")
  } finally {
    host.unmount()
  }
})

it("tracks the active preview, pauses video on switch and unmount, and clears errors after navigating", () => {
  const gif = makeMedia()
  const video = makeMedia({
    kind: "video",
    url: "https://github.com/user-attachments/assets/picker.mp4",
    poster: "https://github.com/user-attachments/assets/poster.png",
    label: "Picker video",
  })
  const {host, pause} = mountMediaVM([gif, video])

  try {
    expect(host.vm.activeIndex).toBe(0)
    expect(host.vm.active).toEqual(gif)
    expect(host.vm.isVideo).toBe(false)
    expect(host.vm.label).toBe(gif.label)
    expect(host.vm.hasImagePlaybackControl).toBe(true)

    host.vm.changePreview(1)
    expect(host.vm.activeIndex).toBe(1)
    expect(host.vm.active).toEqual(video)
    expect(host.vm.isVideo).toBe(true)
    expect(host.vm.hasImagePlaybackControl).toBe(false)

    pause.mockClear()
    host.vm.changePreview(-1)
    expect(pause).toHaveBeenCalledTimes(1)
    expect(host.vm.active).toEqual(gif)

    host.vm.changePreview(1)
    host.vm.handleError()
    expect(host.vm.hasError).toBe(true)

    host.vm.changePreview(-1)
    expect(host.vm.hasError).toBe(false)
    expect(host.vm.active).toEqual(gif)

    pause.mockClear()
  } finally {
    host.unmount()
  }

  expect(pause).toHaveBeenCalledTimes(1)
})

function mountMediaVM(media: WhatsNewMedia[]) {
  const pause = vi.fn()
  const videoRef = ref({pause})
  const host = mount(
    defineComponent({
      setup() {
        return useWhatsNewMedia(media, videoRef)
      },
      render() {
        return h("div")
      },
    }),
  )
  return {host, pause}
}

function makeMedia(overrides: Partial<WhatsNewMedia> = {}): WhatsNewMedia {
  return {kind: "gif", url: "https://github.com/user-attachments/assets/picker.gif", label: "Picker preview", ...overrides}
}

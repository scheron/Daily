import {ref} from "vue"
import {describe, expect, it} from "vitest"

import {useSegmentedNavigation} from "@/composables/useSegmentedNavigation"

const options = [
  {value: "a", label: "A"},
  {value: "b", label: "B"},
  {value: "c", label: "C"},
]

describe("useSegmentedNavigation", () => {
  it("tracks the selected option index and falls back to 0 when no option matches", () => {
    const model = ref("b")
    const {tabStopIndex} = useSegmentedNavigation(options, model)

    expect(tabStopIndex.value).toBe(1)

    model.value = "zzz"
    expect(tabStopIndex.value).toBe(0)

    model.value = "c"
    expect(tabStopIndex.value).toBe(2)
  })

  it("steps and selects with ArrowRight and ArrowLeft, wrapping at both ends", () => {
    const model = ref("a")
    const {stepByKey} = useSegmentedNavigation(options, model)

    expect(stepByKey("ArrowRight", 0)).toBe(1)
    expect(model.value).toBe("b")

    expect(stepByKey("ArrowRight", 2)).toBe(0)
    expect(model.value).toBe("a")

    expect(stepByKey("ArrowLeft", 0)).toBe(2)
    expect(model.value).toBe("c")
  })

  it("steps and selects with ArrowDown and ArrowUp like the horizontal arrows", () => {
    const model = ref("a")
    const {stepByKey} = useSegmentedNavigation(options, model)

    expect(stepByKey("ArrowDown", 0)).toBe(1)
    expect(model.value).toBe("b")

    expect(stepByKey("ArrowUp", 1)).toBe(0)
    expect(model.value).toBe("a")

    expect(stepByKey("ArrowUp", 0)).toBe(2)
    expect(model.value).toBe("c")
  })

  it("jumps to the first option on Home and the last option on End", () => {
    const model = ref("b")
    const {stepByKey} = useSegmentedNavigation(options, model)

    expect(stepByKey("End", 1)).toBe(2)
    expect(model.value).toBe("c")

    expect(stepByKey("Home", 2)).toBe(0)
    expect(model.value).toBe("a")
  })

  it("ignores unrecognized keys and empty option lists without changing the model", () => {
    const model = ref("b")
    const nav = useSegmentedNavigation(options, model)

    expect(nav.stepByKey("Tab", 1)).toBeNull()
    expect(nav.stepByKey("Enter", 1)).toBeNull()
    expect(model.value).toBe("b")

    const emptyNav = useSegmentedNavigation([], model)
    expect(emptyNav.tabStopIndex.value).toBe(0)
    expect(emptyNav.stepByKey("ArrowRight", 0)).toBeNull()
    expect(model.value).toBe("b")
  })
})

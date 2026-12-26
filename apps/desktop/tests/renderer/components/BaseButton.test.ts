// @vitest-environment happy-dom
import {describe, expect, it} from "vitest"

import {mount} from "@vue/test-utils"
import BaseButton from "../../../src/renderer/src/ui/base/BaseButton"

describe("BaseButton", () => {
  it("renders default and custom icon slots and emits click when enabled", async () => {
    const wrapper = mount(BaseButton, {
      props: {icon: "plus"},
      slots: {icon: "CUSTOM", default: "Project"},
      global: {directives: {tooltip: {}}},
    })

    expect(wrapper.text()).toBe("CUSTOMProject")
    await wrapper.trigger("click")
    expect(wrapper.emitted("click")).toHaveLength(1)
    wrapper.unmount()
  })

  it("hides slot content while loading and suppresses clicks when disabled or loading", async () => {
    const wrapper = mount(BaseButton, {
      props: {disabled: true},
      slots: {icon: "CUSTOM", default: "Project"},
      global: {directives: {tooltip: {}}},
    })

    expect(wrapper.text()).toBe("CUSTOMProject")
    await wrapper.trigger("click")
    expect(wrapper.emitted("click")).toBeUndefined()

    await wrapper.setProps({disabled: false, loading: true})

    expect(wrapper.text()).toBe("")
    await wrapper.trigger("click")
    expect(wrapper.emitted("click")).toBeUndefined()
    wrapper.unmount()
  })
})

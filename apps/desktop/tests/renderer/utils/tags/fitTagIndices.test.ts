import {describe, expect, it} from "vitest"

import {fitTagIndices} from "../../../../src/renderer/src/utils/tags/fitTagIndices"

describe("fitTagIndices", () => {
  it("keeps all tags when they fit within the available width without reserving overflow space", () => {
    expect(fitTagIndices([50, 50, 50, 50], 224, 8, 60)).toEqual([0, 1, 2, 3])
    expect(fitTagIndices([40, 40, 40], 128, 4, 34)).toEqual([0, 1, 2])
  })

  it("reserves overflow trigger width as soon as all tags do not fit", () => {
    expect(fitTagIndices([50, 50, 50, 50], 200, 8, 60)).toEqual([0, 1])
    expect(fitTagIndices([50, 50, 50, 50], 120, 8, 60)).toEqual([0])
    expect(fitTagIndices([40, 40, 40], 127, 4, 34)).toEqual([0, 1])
  })

  it("skips oversized tags and keeps later shorter tags in order", () => {
    expect(fitTagIndices([500, 50, 300, 50, 50], 200, 8, 60)).toEqual([1, 3])
    expect(fitTagIndices([150, 40, 40], 120, 4, 34)).toEqual([1])
  })

  it("returns empty when available width cannot fit any tag alongside the overflow trigger", () => {
    expect(fitTagIndices([50, 50], 0, 8, 60)).toEqual([])
    expect(fitTagIndices([50, 50, 50], 117, 8, 60)).toEqual([])
    expect(fitTagIndices([50, 50, 50], 118, 8, 60)).toEqual([0])
  })
})

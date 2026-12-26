// @vitest-environment happy-dom
// @ts-nocheck
import {nextTick} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"

import {flushPromises} from "@vue/test-utils"
import {makeColumn, mountBoardDrag, TODAY, TRACK_TOP, yForIndex} from "../../helpers/boardDrag"
import {mockBridgeIPC} from "../../helpers/bridgeIPC"

function itemsOf(items) {
  return items.map((item) => (item.kind === "task" ? item.task.id : "placeholder"))
}

async function settle() {
  await flushPromises()
  await nextTick()
}

describe("useTaskColumns — the board's pointer drag", () => {
  let board = null
  let bridge = null

  beforeEach(() => {
    bridge = mockBridgeIPC({"tasks:move-by-order": vi.fn().mockResolvedValue({})})
    setActivePinia(createPinia())
  })

  afterEach(() => {
    board?.unmount()
    board = null
    document.body.innerHTML = ""
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  async function setupBoard(seed, options) {
    const {useTasksStore} = await import("../../../src/renderer/src/stores/tasks/tasks.store")
    const realMoveTaskByOrder = useTasksStore().moveTaskByOrder
    board = await mountBoardDrag(seed, options)
    board.tasks.moveTaskByOrder = realMoveTaskByOrder
    return board
  }

  function placeholdersIn(columns) {
    return Object.values(columns.columnItems.value)
      .flat()
      .filter((item) => item.kind === "placeholder")
  }

  describe("TC-6 a press becomes a drag", () => {
    it("starts a drag only once the pointer has moved more than 2 px", async () => {
      const {columns, drag, press, moveOver, find} = await setupBoard(makeColumn("in_progress", ["A", "B", "C", "D"]))

      const y = yForIndex(1)
      press(find("B"), y)
      moveOver("in_progress", y + 2)
      await nextTick()

      expect(drag.draggingTaskId).toBeNull()
      expect(columns.isDragging.value).toBe(false)

      moveOver("in_progress", y + 3)
      await nextTick()

      expect(drag.draggingTaskId).toBe("B")
      expect(columns.isDragging.value).toBe(true)
      expect(itemsOf(columns.columnItems.value.in_progress)).toEqual(["A", "placeholder", "C", "D"])
    })

    it.each([
      ["a button", (card) => card.appendChild(document.createElement("button"))],
      ["a link", (card) => card.appendChild(document.createElement("a"))],
      ["an input", (card) => card.appendChild(document.createElement("input"))],
      [
        "an area marked to be ignored",
        (card) => {
          const area = card.appendChild(document.createElement("div"))
          area.setAttribute("data-draggable-task-ignore", "")
          return area.appendChild(document.createElement("span"))
        },
      ],
    ])("never drags a card pressed on %s", async (_, pick) => {
      const {columns, drag, cardOf, pressOn, moveOver, find} = await setupBoard(makeColumn("in_progress", ["A", "B"]))

      const y = yForIndex(1)
      pressOn(pick(cardOf(find("B"))), y)
      moveOver("in_progress", y + 20)
      await nextTick()

      expect(drag.draggingTaskId).toBeNull()
      expect(columns.isDragging.value).toBe(false)
    })

    it("never drags a card pressed with any button but the main one", async () => {
      const {columns, drag, press, moveOver, find} = await setupBoard(makeColumn("in_progress", ["A", "B"]))

      const y = yForIndex(1)
      press(find("B"), y, 2)
      moveOver("in_progress", y + 20)
      await nextTick()

      expect(drag.draggingTaskId).toBeNull()
      expect(columns.isDragging.value).toBe(false)
    })

    it("never drags while a move is being written, and drags again once it is", async () => {
      const {columns, drag, press, startDrag, moveOver, release, find} = await setupBoard(makeColumn("in_progress", ["A", "B", "C", "D"]))
      let finishWrite = null
      bridge["tasks:move-by-order"].mockReturnValueOnce(new Promise((resolve) => (finishWrite = resolve)))

      startDrag(find("A"), yForIndex(0))
      moveOver("in_progress", yForIndex(2))
      release(yForIndex(2))
      await settle()
      expect(columns.isDragDisabled.value).toBe(true)

      press(find("C"), yForIndex(2))
      moveOver("in_progress", yForIndex(2) + 20)
      await nextTick()
      expect(drag.draggingTaskId).toBeNull()

      release(yForIndex(2) + 20)
      finishWrite({})
      await settle()

      press(find("C"), yForIndex(2))
      moveOver("in_progress", yForIndex(2) + 20)
      await nextTick()
      expect(drag.draggingTaskId).toBe("C")
    })
  })

  describe("TC-7 the gap follows the pointer on the grid", () => {
    it("opens the gap in the slot under the pointer, clamped to the column, and nowhere outside the columns", async () => {
      const {columns, startDrag, moveOver, find} = await setupBoard([
        ...makeColumn("backlog", ["X"], {scheduled: null}),
        ...makeColumn("in_progress", ["A", "B", "C", "D", "E"]),
      ])

      startDrag(find("X"), yForIndex(0))

      function gapAt(y) {
        moveOver("in_progress", y)
        return columns.columnItems.value.in_progress.findIndex((item) => item.kind === "placeholder")
      }

      expect(gapAt(150)).toBe(0)
      expect(gapAt(305)).toBe(0)
      expect(gapAt(306)).toBe(1)
      expect(gapAt(1100)).toBe(4)
      expect(gapAt(1600)).toBe(5)
      expect(columns.columnItems.value.in_progress).toHaveLength(6)
      expect(itemsOf(columns.columnItems.value.backlog)).toEqual([])

      moveOver(null, 400)
      expect(placeholdersIn(columns)).toHaveLength(0)

      expect(gapAt(407)).toBe(1)
    })

    it("moves the gap as the column scrolls under a pointer that stays still", async () => {
      const {columns, tracks, startDrag, moveOver, find} = await setupBoard([
        ...makeColumn("backlog", ["X"], {scheduled: null}),
        ...makeColumn("in_progress", ["A", "B", "C", "D", "E"]),
      ])

      startDrag(find("X"), yForIndex(0))
      moveOver("in_progress", 407)
      expect(columns.columnItems.value.in_progress.findIndex((item) => item.kind === "placeholder")).toBe(1)

      tracks.in_progress.getBoundingClientRect.mockReturnValue({
        top: TRACK_TOP - 412,
        bottom: TRACK_TOP + 288,
        left: 0,
        right: 370,
        width: 370,
        height: 700,
      })
      tracks.in_progress.parentElement.dispatchEvent(new Event("scroll"))

      expect(columns.columnItems.value.in_progress.findIndex((item) => item.kind === "placeholder")).toBe(3)
    })
  })

  describe("autoscroll near the edges", () => {
    function scrollable(element, rect, size) {
      vi.spyOn(element, "getBoundingClientRect").mockReturnValue({width: rect.right - rect.left, height: rect.bottom - rect.top, ...rect})
      for (const [key, value] of Object.entries(size)) Object.defineProperty(element, key, {value, configurable: true})
    }

    async function frames(count) {
      for (let index = 0; index < count; index++) await new Promise((resolve) => requestAnimationFrame(resolve))
    }

    it("scrolls a column by itself while the pointer is held near its bottom edge, and stops once the drag ends", async () => {
      const {tracks, startDrag, moveOver, release, find} = await setupBoard(makeColumn("in_progress", ["A", "B"]))
      const list = tracks.in_progress.parentElement
      scrollable(list, {top: 0, bottom: 700, left: 0, right: 370}, {scrollHeight: 5000, clientHeight: 700})

      startDrag(find("A"), yForIndex(0))
      moveOver("in_progress", 690)
      await frames(3)
      const scrolled = list.scrollTop
      expect(scrolled).toBeGreaterThan(0)

      release(690)
      await frames(3)
      expect(list.scrollTop).toBe(scrolled)
    })

    it("scrolls the board sideways only while a dragged card is held near its left or right edge", async () => {
      const {boardEl, startDrag, moveOver, release, find} = await setupBoard(makeColumn("in_progress", ["A", "B"]))
      scrollable(boardEl, {top: 450, bottom: 2000, left: 0, right: 1000}, {scrollWidth: 1600, clientWidth: 1000})
      const y = yForIndex(0) + 20

      function holdAt(x) {
        window.dispatchEvent(new PointerEvent("pointermove", {bubbles: true, clientX: x, clientY: y, pointerId: 1}))
      }

      startDrag(find("A"), yForIndex(0))
      moveOver("in_progress", y)
      holdAt(990)
      await frames(6)
      const scrolledRight = boardEl.scrollLeft
      expect(scrolledRight).toBeGreaterThan(0)

      holdAt(500)
      await frames(3)
      expect(boardEl.scrollLeft).toBe(scrolledRight)

      holdAt(10)
      await frames(2)
      const scrolledLeft = boardEl.scrollLeft
      expect(scrolledLeft).toBeLessThan(scrolledRight)
      expect(scrolledLeft).toBeGreaterThan(0)

      moveOver(null, y)
      await frames(3)
      expect(boardEl.scrollLeft).toBe(scrolledLeft)

      moveOver("in_progress", y)
      holdAt(990)
      await frames(3)
      const scrolledAgain = boardEl.scrollLeft
      expect(scrolledAgain).toBeGreaterThan(scrolledLeft)

      release(y)
      await frames(3)
      expect(boardEl.scrollLeft).toBe(scrolledAgain)
    })
  })

  describe("TC-8 a reorder in the day frame", () => {
    it.each([
      ["small", 99.6],
      ["normal", 114],
      ["large", 128.4],
    ])("targets compact drop slots at %s text size", async (fontSize, step) => {
      const {columns, startDrag, moveOver, release, find} = await setupBoard(makeColumn("in_progress", ["A", "B", "C", "D"]), {
        taskView: "compact",
        fontSize,
      })
      startDrag(find("B"), yForIndex(1, step))
      moveOver("in_progress", yForIndex(2, step))
      expect(itemsOf(columns.columnItems.value.in_progress)).toEqual(["A", "C", "placeholder", "D"])
      release(yForIndex(2, step))
      await settle()
      expect(bridge["tasks:move-by-order"]).toHaveBeenCalledWith({
        taskId: "B",
        boardMode: "normal",
        targetTaskId: "D",
        position: "before",
        activeDate: TODAY,
        acrossProjects: false,
      })
      expect(itemsOf(columns.columnItems.value.in_progress)).toEqual(["A", "C", "B", "D"])
    })

    it.each([
      [2, {targetTaskId: "D", position: "before"}, ["A", "C", "B", "D"]],
      [3, {targetTaskId: null, position: "after"}, ["A", "C", "D", "B"]],
    ])("writes a drop at index %i at once, against the card that follows it", async (index, target, expectedOrder) => {
      const {columns, startDrag, moveOver, release, find} = await setupBoard(makeColumn("in_progress", ["A", "B", "C", "D"]))
      vi.useFakeTimers()

      startDrag(find("B"), yForIndex(1))
      moveOver("in_progress", yForIndex(index))
      release(yForIndex(index))

      expect(bridge["tasks:move-by-order"]).toHaveBeenCalledTimes(1)
      expect(bridge["tasks:move-by-order"]).toHaveBeenCalledWith({
        taskId: "B",
        boardMode: "normal",
        ...target,
        activeDate: TODAY,
        acrossProjects: false,
      })
      expect(itemsOf(columns.columnItems.value.in_progress)).toEqual(expectedOrder)
    })

    it("writes nothing for a card dropped back at its own place", async () => {
      const {columns, startDrag, moveOver, release, find} = await setupBoard(makeColumn("in_progress", ["A", "B", "C", "D"]))
      vi.useFakeTimers()

      startDrag(find("B"), yForIndex(1))
      moveOver("in_progress", yForIndex(2))
      moveOver("in_progress", yForIndex(1))
      release(yForIndex(1))
      await vi.runAllTimersAsync()

      expect(bridge["tasks:move-by-order"]).not.toHaveBeenCalled()
      expect(itemsOf(columns.columnItems.value.in_progress)).toEqual(["A", "B", "C", "D"])
    })

    it("writes nothing for a card let go where it was pressed, low on the card", async () => {
      const {columns, press, moveOver, release, find} = await setupBoard(makeColumn("in_progress", ["A", "B", "C", "D"]))
      vi.useFakeTimers()

      const lowOnB = TRACK_TOP + 206 + 180
      press(find("B"), lowOnB)
      moveOver("in_progress", lowOnB + 4)
      expect(itemsOf(columns.columnItems.value.in_progress)).toEqual(["A", "placeholder", "C", "D"])

      release(lowOnB)
      await vi.runAllTimersAsync()

      expect(bridge["tasks:move-by-order"]).not.toHaveBeenCalled()
    })

    it("writes nothing for the last card dropped below the end of its own column", async () => {
      const {startDrag, moveOver, release, find} = await setupBoard(makeColumn("in_progress", ["A", "B", "C", "D"]))
      vi.useFakeTimers()

      startDrag(find("D"), yForIndex(3))
      moveOver("in_progress", yForIndex(8))
      release(yForIndex(8))
      await vi.runAllTimersAsync()

      expect(bridge["tasks:move-by-order"]).not.toHaveBeenCalled()
    })
  })

  describe("TC-9 a reorder in the milestone frame", () => {
    it("writes nothing and shows the card at its sorted place again", async () => {
      const {columns, startDrag, moveOver, release, find} = await setupBoard(makeColumn("in_progress", ["A", "B", "C", "D"]), {
        frame: "milestone",
      })
      vi.useFakeTimers()

      startDrag(find("B"), yForIndex(1))
      moveOver("in_progress", yForIndex(3))
      expect(itemsOf(columns.columnItems.value.in_progress)).toEqual(["A", "C", "D", "placeholder"])

      release(yForIndex(3))
      await vi.runAllTimersAsync()

      expect(bridge["tasks:move-by-order"]).not.toHaveBeenCalled()
      expect(itemsOf(columns.columnItems.value.in_progress)).toEqual(["A", "B", "C", "D"])
    })
  })

  describe("agent stages", () => {
    it.each(["normal", "agents"])("keeps a milestone task's actual day when moving to another column in %s", async (boardMode) => {
      const date = "2030-01-02"
      const {columns, startDrag, moveOver, release, find} = await setupBoard(
        [...makeColumn("ready_to_merge", ["ready"], {scheduled: {date, time: "09:00", timezone: "UTC"}})],
        {frame: "milestone", boardMode},
      )
      vi.useFakeTimers()
      startDrag(find("ready"), yForIndex(0))
      moveOver("done", yForIndex(0))
      release(yForIndex(0))
      expect(columns.columnItems.value.done[0].task.scheduled.date).toBe(date)
      await vi.runAllTimersAsync()
      expect(bridge["tasks:move-by-order"]).toHaveBeenCalledWith({
        taskId: "ready",
        targetStatus: "done",
        boardMode,
        targetTaskId: null,
        position: "after",
        activeDate: date,
        acrossProjects: false,
      })
    })

    it("clears a dated Ready task's optimistic day when explicitly dropped in Backlog", async () => {
      const {columns, startDrag, moveOver, release, find} = await setupBoard(makeColumn("ready_for_agent", ["ready"]), {boardMode: "agents"})
      vi.useFakeTimers()
      startDrag(find("ready"), yForIndex(0))
      moveOver("backlog", yForIndex(0))
      release(yForIndex(0))
      expect(columns.columnItems.value.backlog[0].task.status).toBe("backlog")
      expect(columns.columnItems.value.backlog[0].task.scheduled).toBeNull()
      await vi.runAllTimersAsync()
    })

    it.each(["regular", "compact"])("reorders mixed Normal Backlog without changing exact status in %s", async (taskView) => {
      const {columns, startDrag, moveOver, release, find} = await setupBoard(
        [
          ...makeColumn("backlog", ["first"], {scheduled: null, orderIndex: 100}),
          ...makeColumn("ready_for_agent", ["ready"], {scheduled: null, orderIndex: 200}),
          ...makeColumn("backlog", ["last"], {scheduled: null, orderIndex: 300}),
        ],
        {taskView},
      )
      const step = taskView === "compact" ? 114 : 206
      startDrag(find("ready"), yForIndex(1, step))
      moveOver("backlog", yForIndex(0, step))
      release(yForIndex(0, step))
      await settle()
      expect(itemsOf(columns.columnItems.value.backlog)).toEqual(["ready", "first", "last"])
      expect(columns.columnItems.value.backlog[0].task).toMatchObject({status: "ready_for_agent", scheduled: null})
      expect(bridge["tasks:move-by-order"]).toHaveBeenCalledWith({
        taskId: "ready",
        boardMode: "normal",
        targetTaskId: "first",
        position: "before",
        activeDate: TODAY,
        acrossProjects: false,
      })
    })
  })

  describe("TC-10 a move to another column", () => {
    it.each([
      ["day", {targetTaskId: "Y", position: "before"}],
      ["milestone", {targetTaskId: null, position: "after"}],
    ])("lands the card optimistically before committing the cross-column write in the %s frame", async (frame, target) => {
      const {columns, startDrag, moveOver, release, find} = await setupBoard(
        [...makeColumn("in_progress", ["A", "B"]), ...makeColumn("done", ["X", "Y"])],
        {frame},
      )
      vi.useFakeTimers()

      startDrag(find("A"), yForIndex(0))
      moveOver("done", yForIndex(1))
      release(yForIndex(1))

      expect(itemsOf(columns.columnItems.value.done)).toEqual(["X", "A", "Y"])
      expect(columns.columnItems.value.done[1].task.status).toBe("done")
      expect(itemsOf(columns.columnItems.value.in_progress)).toEqual(["B"])
      expect(bridge["tasks:move-by-order"]).not.toHaveBeenCalled()

      await vi.runAllTimersAsync()
      expect(bridge["tasks:move-by-order"]).toHaveBeenCalledTimes(1)
      expect(bridge["tasks:move-by-order"]).toHaveBeenCalledWith({
        taskId: "A",
        targetStatus: "done",
        boardMode: "normal",
        ...target,
        activeDate: TODAY,
        acrossProjects: false,
      })
    })

    it("puts the card back at its old place when the write fails", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {})
      const {columns, startDrag, moveOver, release, find} = await setupBoard([
        ...makeColumn("in_progress", ["A", "B"]),
        ...makeColumn("done", ["X", "Y"]),
      ])
      bridge["tasks:move-by-order"].mockRejectedValueOnce(new Error("write failed"))
      vi.useFakeTimers()

      startDrag(find("A"), yForIndex(0))
      moveOver("done", yForIndex(1))
      release(yForIndex(1))
      await vi.runAllTimersAsync()
      await settle()

      expect(bridge["tasks:move-by-order"]).toHaveBeenCalledTimes(1)
      expect(itemsOf(columns.columnItems.value.in_progress)).toEqual(["A", "B"])
      expect(itemsOf(columns.columnItems.value.done)).toEqual(["X", "Y"])
    })
  })

  describe("a hidden status chip", () => {
    it("preserves exact status and order when a grouped Normal task drops on its source chip", async () => {
      const {columns, chipOf, startDrag, hover, release, find} = await setupBoard([
        ...makeColumn("backlog", ["first"], {scheduled: null, orderIndex: 100}),
        ...makeColumn("ready_for_agent", ["ready"], {scheduled: null, orderIndex: 200}),
        ...makeColumn("backlog", ["last"], {scheduled: null, orderIndex: 300}),
      ])
      const chip = chipOf("backlog")
      vi.useFakeTimers()

      startDrag(find("ready"), yForIndex(1))
      hover(chip, 20)
      release(20)
      expect(itemsOf(columns.columnItems.value.backlog)).toEqual(["first", "ready", "last"])
      expect(columns.columnItems.value.backlog[1].task.status).toBe("ready_for_agent")
      await vi.runAllTimersAsync()

      expect(itemsOf(columns.columnItems.value.backlog)).toEqual(["first", "ready", "last"])
      expect(find("ready")).toMatchObject({status: "ready_for_agent", orderIndex: 200, scheduled: null})
      expect(bridge["tasks:move-by-order"]).not.toHaveBeenCalled()
    })

    it("uses the release coordinates to accept a chip without a final pointer move", async () => {
      const {columns, chipOf, tracks, startDrag, release, find} = await setupBoard([
        ...makeColumn("in_progress", ["A", "B"]),
        ...makeColumn("done", ["X"]),
      ])
      const chip = chipOf("done")
      document.elementFromPoint.mockImplementation((_, y) => (y === 20 ? chip : tracks.in_progress))
      vi.useFakeTimers()

      startDrag(find("A"), yForIndex(0))
      release(20)

      expect(itemsOf(columns.columnItems.value.done)).toEqual(["X", "A"])
      expect(columns.columnItems.value.done[1].task.status).toBe("done")
      await vi.runAllTimersAsync()
    })

    it("uses the release coordinates to reject a stale chip hover outside the board", async () => {
      const {columns, chipOf, tracks, startDrag, hover, release, find} = await setupBoard([
        ...makeColumn("in_progress", ["A", "B"]),
        ...makeColumn("done", ["X"]),
      ])
      const chip = chipOf("done")
      document.elementFromPoint.mockImplementation((_, y) => (y === 20 ? chip : y === 400 ? null : tracks.in_progress))
      vi.useFakeTimers()

      startDrag(find("A"), yForIndex(0))
      hover(chip, 20)
      release(400)
      await vi.runAllTimersAsync()

      expect(itemsOf(columns.columnItems.value.in_progress)).toEqual(["A", "B"])
      expect(itemsOf(columns.columnItems.value.done)).toEqual(["X"])
      expect(bridge["tasks:move-by-order"]).not.toHaveBeenCalled()
    })

    it("appends a dropped task without revealing the chip's column", async () => {
      const {columns, ui, drag, chipOf, startDrag, hover, release, find} = await setupBoard(
        [...makeColumn("in_progress", ["A", "B"], {branchId: "other"}), ...makeColumn("done", ["X", "Y"])],
        {allProjects: true},
      )
      const chip = chipOf("done")
      ui.setSectionCollapsed("done", true)
      vi.useFakeTimers()

      startDrag(find("A"), yForIndex(0))
      hover(chip, 20)
      expect(columns.hoveredChipStatus.value).toBe("done")
      release(20)

      expect(columns.hoveredChipStatus.value).toBeNull()
      expect(itemsOf(columns.columnItems.value.done)).toEqual(["X", "Y", "A"])
      expect(columns.columnItems.value.done[2].task.status).toBe("done")
      expect(itemsOf(columns.columnItems.value.in_progress)).toEqual(["B"])
      expect(ui.sectionsCollapsed.done).toBe(true)
      expect(drag.isOverDropZone).toBe(false)
      await vi.runAllTimersAsync()
      expect(bridge["tasks:move-by-order"]).toHaveBeenCalledWith({
        taskId: "A",
        targetStatus: "done",
        boardMode: "normal",
        targetTaskId: null,
        position: "after",
        activeDate: TODAY,
        acrossProjects: true,
      })
    })

    it.each([
      ["Escape", () => window.dispatchEvent(new KeyboardEvent("keydown", {key: "Escape", bubbles: true}))],
      ["pointer cancellation", () => window.dispatchEvent(new PointerEvent("pointercancel", {pointerId: 1, bubbles: true}))],
      ["window blur", () => window.dispatchEvent(new Event("blur"))],
      ["unmount", ({unmount}) => unmount()],
    ])("clears chip acceptance without a move after %s", async (_, end) => {
      const board = await setupBoard([...makeColumn("in_progress", ["A", "B"]), ...makeColumn("done", ["X"])])
      const {columns, drag, chipOf, startDrag, hover, release, find} = board
      const chip = chipOf("done")
      vi.useFakeTimers()

      startDrag(find("A"), yForIndex(0))
      hover(chip, 20)
      expect(columns.hoveredChipStatus.value).toBe("done")
      end(board)
      expect(columns.hoveredChipStatus.value).toBeNull()
      release(20)
      await vi.runAllTimersAsync()

      expect(columns.hoveredChipStatus.value).toBeNull()
      expect(drag.draggingTaskId).toBeNull()
      expect(itemsOf(columns.columnItems.value.in_progress)).toEqual(["A", "B"])
      expect(itemsOf(columns.columnItems.value.done)).toEqual(["X"])
      expect(bridge["tasks:move-by-order"]).not.toHaveBeenCalled()
    })

    it("clears chip acceptance on leaving and still accepts an ordinary column drop", async () => {
      const {columns, chipOf, startDrag, hover, moveOver, release, find} = await setupBoard([
        ...makeColumn("in_progress", ["A", "B"]),
        ...makeColumn("done", ["X", "Y"]),
      ])
      vi.useFakeTimers()

      startDrag(find("A"), yForIndex(0))
      hover(chipOf("done"), 20)
      expect(columns.hoveredChipStatus.value).toBe("done")
      moveOver(null, 400)
      expect(columns.hoveredChipStatus.value).toBeNull()
      expect(placeholdersIn(columns)).toHaveLength(0)
      moveOver("done", yForIndex(1))
      release(yForIndex(1))

      expect(itemsOf(columns.columnItems.value.done)).toEqual(["X", "A", "Y"])
      expect(columns.hoveredChipStatus.value).toBeNull()
      await vi.runAllTimersAsync()
    })

    it.each(["normal", "agents"])("keeps a milestone task's date and project scope through a chip drop in %s", async (boardMode) => {
      const date = "2030-01-02"
      const {columns, chipOf, startDrag, hover, release, find} = await setupBoard(
        [...makeColumn("ready_to_merge", ["ready"], {scheduled: {date, time: "09:00", timezone: "UTC"}}), ...makeColumn("done", ["X"])],
        {frame: "milestone", boardMode, allProjects: true},
      )
      vi.useFakeTimers()

      startDrag(find("ready"), yForIndex(0))
      hover(chipOf("done"), 20)
      release(20)

      const landed = columns.columnItems.value.done.find((item) => item.kind === "task" && item.task.id === "ready").task
      expect(landed).toMatchObject({status: "done", branchId: "main", scheduled: {date, time: "09:00", timezone: "UTC"}})
      await vi.runAllTimersAsync()
      expect(bridge["tasks:move-by-order"]).toHaveBeenCalledWith({
        taskId: "ready",
        targetStatus: "done",
        boardMode,
        targetTaskId: null,
        position: "after",
        activeDate: date,
        acrossProjects: false,
      })
    })

    it("clears a dated Agent task's schedule when dropped onto the Backlog chip", async () => {
      const {columns, chipOf, startDrag, hover, release, find} = await setupBoard(
        [...makeColumn("ready_for_agent", ["ready"]), ...makeColumn("backlog", ["X"], {scheduled: null})],
        {boardMode: "agents"},
      )
      vi.useFakeTimers()

      startDrag(find("ready"), yForIndex(0))
      hover(chipOf("backlog"), 20)
      release(20)

      expect(itemsOf(columns.columnItems.value.backlog)).toEqual(["X", "ready"])
      expect(columns.columnItems.value.backlog[1].task).toMatchObject({status: "backlog", scheduled: null})
      await vi.runAllTimersAsync()
      expect(bridge["tasks:move-by-order"].mock.calls[0][0]).toMatchObject({targetStatus: "backlog", boardMode: "agents", activeDate: TODAY})
    })

    it("stops both scroll axes over a chip using mocked scroll geometry", async () => {
      const {boardEl, tracks, chipOf, startDrag, hover, find} = await setupBoard([
        ...makeColumn("in_progress", ["A", "B"]),
        ...makeColumn("done", ["X"]),
      ])
      const list = tracks.in_progress.parentElement
      vi.spyOn(boardEl, "getBoundingClientRect").mockReturnValue({left: 0, right: 370})
      vi.spyOn(list, "getBoundingClientRect").mockReturnValue({top: 100, bottom: 800})
      Object.defineProperties(boardEl, {scrollWidth: {value: 1000}, clientWidth: {value: 370}})
      Object.defineProperties(list, {scrollHeight: {value: 1000}, clientHeight: {value: 700}})
      boardEl.scrollLeft = 200
      list.scrollTop = 200
      vi.useFakeTimers()

      startDrag(find("A"), yForIndex(0))
      await vi.advanceTimersByTimeAsync(20)
      expect(boardEl.scrollLeft).toBeLessThan(200)
      expect(list.scrollTop).toBeLessThan(200)

      hover(chipOf("done"), 20)
      const stopped = {x: boardEl.scrollLeft, y: list.scrollTop}
      await vi.advanceTimersByTimeAsync(100)
      expect({x: boardEl.scrollLeft, y: list.scrollTop}).toEqual(stopped)
    })
  })

  describe("TC-11 a release inside the calendar dock", () => {
    it("writes no column move for a drag released inside a drop zone", async () => {
      const {drag, startDrag, moveOver, release, find} = await setupBoard([
        ...makeColumn("backlog", ["X"], {scheduled: null}),
        ...makeColumn("in_progress", ["A"]),
      ])
      vi.useFakeTimers()

      startDrag(find("X"), yForIndex(0))
      moveOver("in_progress", yForIndex(1))
      drag.setReleasedInsideDropZone(true)
      release(yForIndex(1))
      await vi.runAllTimersAsync()

      expect(bridge["tasks:move-by-order"]).not.toHaveBeenCalled()
    })

    it("writes the column move for a drag released over a column", async () => {
      const {startDrag, moveOver, release, find} = await setupBoard([
        ...makeColumn("backlog", ["X"], {scheduled: null}),
        ...makeColumn("in_progress", ["A"]),
      ])
      vi.useFakeTimers()

      startDrag(find("X"), yForIndex(0))
      moveOver("in_progress", yForIndex(1))
      release(yForIndex(1))
      await vi.runAllTimersAsync()

      expect(bridge["tasks:move-by-order"]).toHaveBeenCalledTimes(1)
    })

    it("ends a drag dropped on a day through the release, swallowing the click after it", async () => {
      const {tasks, drag, startDrag, moveOver, release, find} = await setupBoard(makeColumn("in_progress", ["A", "B"]))
      const clicked = vi.fn()
      const dayCell = document.body.appendChild(document.createElement("div"))
      dayCell.addEventListener("click", clicked)

      startDrag(find("A"), yForIndex(0))
      moveOver(null, 400)
      drag.setReleasedInsideDropZone(true)
      tasks.tasks = tasks.tasks.map((task) => (task.id === "A" ? {...task, scheduled: {...task.scheduled, date: "2099-01-01"}} : task))
      await nextTick()
      release(400)
      dayCell.dispatchEvent(new MouseEvent("click", {bubbles: true}))

      expect(clicked).not.toHaveBeenCalled()
      expect(drag.draggingTaskId).toBeNull()
      expect(bridge["tasks:move-by-order"]).not.toHaveBeenCalled()
    })
  })

  describe("TC-12 a drag that ends without a drop", () => {
    it.each([
      ["view", {appearance: {taskView: "compact"}}, {}],
      ["text size", {typography: {fontSize: "large"}}, {taskView: "compact"}],
      ["regular text size", {typography: {fontSize: "large"}}, {}],
    ])("cancels an uncommitted drag when %s changes without writing a task", async (_, patch, options) => {
      const {settings, drag, columns, startDrag, moveOver, release, find} = await setupBoard(makeColumn("in_progress", ["A", "B", "C"]), options)
      startDrag(find("B"), yForIndex(1))
      moveOver("in_progress", yForIndex(2))
      settings.settings = {...settings.settings, ...patch}
      await nextTick()
      release(yForIndex(2))
      await settle()

      expect(drag.draggingTaskId).toBeNull()
      expect(columns.isDragging.value).toBe(false)
      expect(itemsOf(columns.columnItems.value.in_progress)).toEqual(["A", "B", "C"])
      expect(bridge["tasks:move-by-order"]).not.toHaveBeenCalled()
    })

    it("cancels a pending press on a view change before it can become a drag", async () => {
      const {settings, drag, press, moveOver, release, find} = await setupBoard(makeColumn("in_progress", ["A", "B", "C"]))
      press(find("B"), yForIndex(1))
      settings.settings.appearance.taskView = "compact"
      await nextTick()
      moveOver("in_progress", yForIndex(2, 114))
      release(yForIndex(2, 114))
      expect(drag.draggingTaskId).toBeNull()
      expect(bridge["tasks:move-by-order"]).not.toHaveBeenCalled()
    })

    it.each([
      ["Esc is pressed", () => window.dispatchEvent(new KeyboardEvent("keydown", {key: "Escape", bubbles: true}))],
      [
        "the pointer is released outside every column and drop zone",
        ({moveOver, release}) => {
          moveOver(null, 400)
          release(400)
        },
      ],
      ["the pointer is cancelled", () => window.dispatchEvent(new PointerEvent("pointercancel", {bubbles: true, pointerId: 1}))],
      [
        "the dragged task disappears from the store",
        ({tasks}) => {
          tasks.tasks = tasks.tasks.filter((task) => task.id !== "B")
        },
      ],
    ])("writes nothing and ends the drag when %s", async (_, end) => {
      const board = await setupBoard([...makeColumn("in_progress", ["A", "B", "C"]), ...makeColumn("done", ["X"])])
      const {drag, columns, startDrag, moveOver, find} = board
      vi.useFakeTimers()

      startDrag(find("B"), yForIndex(1))
      moveOver("done", yForIndex(0))
      expect(placeholdersIn(columns)).toHaveLength(1)

      end(board)
      await vi.runAllTimersAsync()

      expect(bridge["tasks:move-by-order"]).not.toHaveBeenCalled()
      expect(drag.draggingTaskId).toBeNull()
      expect(columns.isDragging.value).toBe(false)
      expect(placeholdersIn(columns)).toHaveLength(0)

      window.dispatchEvent(new Event("scroll"))
      expect(placeholdersIn(columns)).toHaveLength(0)
    })
  })

  describe("TC-13 the click after a drag", () => {
    it("swallows the click that ends a drag and lets a later plain click activate the card", async () => {
      const {cardOf, pressOn, moveOver, release, find} = await setupBoard(makeColumn("in_progress", ["A", "B"]))
      const card = cardOf(find("A"))
      const onCardClick = vi.fn()
      card.addEventListener("click", onCardClick)

      async function clickCard() {
        card.dispatchEvent(new MouseEvent("click", {bubbles: true}))
        await new Promise((resolve) => setTimeout(resolve, 0))
      }

      pressOn(card, yForIndex(0))
      moveOver("in_progress", yForIndex(0) + 20)
      release(yForIndex(0) + 20)
      await clickCard()
      expect(onCardClick).not.toHaveBeenCalled()

      pressOn(card, yForIndex(0))
      moveOver("in_progress", yForIndex(0) + 20)
      release(yForIndex(0) + 20)
      await new Promise((resolve) => setTimeout(resolve, 0))

      pressOn(card, yForIndex(0))
      release(yForIndex(0))
      await clickCard()
      expect(onCardClick).toHaveBeenCalledTimes(1)
    })
  })

  describe("TC-14 a column collapsing mid-drag", () => {
    it("keeps the drag alive and writes the move where the card is dropped", async () => {
      const {drag, columns, ui, startDrag, moveOver, release, find} = await setupBoard([
        ...makeColumn("in_progress", ["A", "B"]),
        ...makeColumn("done", ["X"]),
        ...makeColumn("backlog", ["Z"], {scheduled: null}),
      ])
      vi.useFakeTimers()

      startDrag(find("A"), yForIndex(0))
      moveOver("in_progress", yForIndex(1))
      ui.setSectionCollapsed("done", true)
      await nextTick()

      expect(drag.draggingTaskId).toBe("A")
      expect(columns.isDragging.value).toBe(true)

      moveOver("backlog", yForIndex(1))
      release(yForIndex(1))
      await vi.runAllTimersAsync()

      expect(bridge["tasks:move-by-order"]).toHaveBeenCalledTimes(1)
      expect(bridge["tasks:move-by-order"].mock.calls[0][0]).toMatchObject({taskId: "A", targetStatus: "backlog"})
    })
  })
})

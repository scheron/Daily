# Selection menus

About: Lists for selecting one value: status, priority, project, milestone, or AI model.

## same-as-priority

Selection menus follow the priority and status menus: each selected row has a gray checkmark on the right, without a highlight color


- Open the project menu in the dock, the card context menu, and task details → the selected project has a gray checkmark on the right. Its name and icon keep their normal color.
- Open the milestone menu for a task with a milestone → its milestone has a gray checkmark on the right.
- Open Settings → AI → model selection → the current model has a gray checkmark on the right. Its name keeps its normal color.
Why: consistent menus are easy to read without learning each one. The priority and status menus set the pattern.

## no-milestone-row

Show No milestone as the first row of the milestone menu in task details and the card context menu; selecting it clears the milestone, and a click on the selected milestone keeps it


- Open Milestone in the details of a task with a milestone → the first row is No milestone and the task's milestone is checked. Select No milestone → the field shows "No milestone" in grey. Open the menu again → No milestone is checked.
- Right-click a card with a milestone → Milestone → No milestone → the task has no milestone, and the card no longer shows one.
- In task details and in the card context menu, click the milestone that is already checked → the menu closes, the task keeps its milestone, and its update time stays the same.
- Type "no mil" in the milestone menu → No milestone stays. Type a milestone's name → No milestone is gone. Type "no milestone" → there is no Create row.
- Open Milestone for a task whose project has no milestones → the only row is No milestone, and it is checked. Type a new name → a Create row appears.
Why: select the empty value from the list, as with No project and No priority, so the way to clear a milestone is visible

## milestone-search-stays-fixed

In task details, only the milestone choices scroll; the search field stays fixed at every interface size


- In task details, open Milestone for a project with at least 16 milestones at each interface size; scroll the choices to the last milestone → choices move, the search field stays fixed, the last milestone is reachable, and the popup has no second scrollable region.
- Open Milestone for a project with no milestones → No milestone is available; enter a new name → Create is reachable. The short menu needs no scrollbar.
Why: one scrolling region keeps search reachable and removes competing scrollbars

## card-status-matches-editor

The card context menu's Status submenu uses the same status combobox as task details: every status row shows its semantic colored icon, plain label text, and a gray checkmark on the right for the current status (without a row highlight color), filtered to the active board mode's columns.
Why: consistent status presentation and board-mode filtering across the card menu and task details remove visual mismatch and follow `menus#same-as-priority`.
Done: Right-click a task card and hover Status -> the status combobox opens with search input, colored status icons matching `StatusProperty`, a gray checkmark on the current status (no colored row highlight), and options matching the current board mode.
Done: Select a different status in the card context menu's Status combobox -> the task moves to that status and the context menu closes.
Done: Click the currently checked status in the card context menu's Status combobox -> the context menu closes and the task keeps its current status without changing.

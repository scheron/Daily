# Card context menu status colors

## Why
The task card context menu's Status submenu currently renders plain rows with monochrome icons and a colored background highlight only on the active row, diverging from the task editor's status selector (`StatusCombobox`) and from `menus#same-as-priority`. Reusing the same status combobox in the card context menu restores consistent status colors, board-mode option filtering, and selection checkmarks across both surfaces.

## Spec
+ menus#card-status-matches-editor
The card context menu's Status submenu uses the same status combobox as task details: every status row shows its semantic colored icon, plain label text, and a gray checkmark on the right for the current status (without a row highlight color), filtered to the active board mode's columns.
Why: consistent status presentation and board-mode filtering across the card menu and task details remove visual mismatch and follow `menus#same-as-priority`.
Done: Right-click a task card and hover Status -> the status combobox opens with search input, colored status icons matching `StatusProperty`, a gray checkmark on the current status (no colored row highlight), and options matching the current board mode.
Done: Select a different status in the card context menu's Status combobox -> the task moves to that status and the context menu closes.
Done: Click the currently checked status in the card context menu's Status combobox -> the context menu closes and the task keeps its current status without changing.

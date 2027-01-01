# Task Editor

About: Editing a task and its properties and subtasks in the task panel.

## subtask-draft

The New subtask row offers Open subtask immediately, even when empty. The row and full Markdown editor share one unsaved draft. Back focuses the row again. Editing the first line there preserves the remaining Markdown and attachments.
Moving between the row and full editor neither saves nor discards the draft. Leaving the row for another control removes an empty draft and adds a nonempty one exactly once. For a new parent task, the subtask stays pending until the parent is saved.
Why: People can start with a short title, add detail and return to the list without losing work or creating duplicate subtasks.
Done: Open an empty New subtask row in the full editor and go Back -> the empty row has focus. Move focus elsewhere -> the row disappears and the subtask count is unchanged.
Done: Type a title, open the editor, add a formatted second paragraph and an attachment, go Back, edit the title and reopen -> the complete draft is present. Go Back and leave the row -> exactly one subtask contains the revised title, paragraph and attachment.
Done: Repeat with a new parent task -> the subtask appears once in the draft. Save and reopen the parent -> one copy remains with all its content.

## property-labels

Task property values show the full height of their letters at every interface size. Long values still fit on one line with an ellipsis when width runs out.
Why: Cutting off the bottoms of letters makes even short values like Backlog hard to read.
Done: In the Electron task panel, inspect Backlog at each interface size -> the entire lower curve of the g is visible and the icon stays aligned.
Done: Narrow the panel with a long project or milestone name containing g, p and y -> the visible letters retain their descenders and the name ends with an ellipsis.

## task-reference-chips

Inside the task panel's task description, comment list, full comment editor, and full subtask editor, any standalone task ID (`DT-` followed by 21 ASCII letters or digits) that resolves to a live, non-deleted task automatically displays as a compact inline chip showing the referenced task's status icon and 6-character short hash in its status color, aligned to the line without inflating line height.
The underlying Markdown remains plain `DT-…` text so copying, undo, sync, and MCP stay lossless. IDs inside inline code, code blocks, or links, legacy unprefixed IDs, and unknown or deleted IDs remain plain text. Single-line subtask rows, board cards, search results, and settings editors do not convert task IDs into chips.
Hovering or keyboard-focusing a chip opens the task preview popup aligned to the left of the task panel, without any native browser tooltip (`title`) on the chip. Inside the preview popup, long task bodies scroll independently, images stay height-constrained, and referenced task IDs render read-only with no recursive popups. Pressing Escape dismisses a visible preview popup without closing the task panel or a nested editor.
Clicking a chip opens the referenced task in the task panel. Pending edits in a nested comment or subtask editor flush first, and unsaved changes in the current task are protected by the existing confirmation dialog before switching. When a referenced task's status changes or it is deleted, visible chips update live without marking an open editor dirty.
Why: Users can read status at a glance, preview full task details in context, and navigate across tasks safely while keeping Markdown storage and clipboard text completely plain and lossless.
Done: Open a task referencing a long-text task and an image-bearing task in its description, a comment, the full comment editor, and the full subtask editor -> each live `DT-…` ID renders as a compact inline chip with status icon and short hash and no native `title` attribute; hovering shows the scrollable preview popup with constrained images to the left of the task panel, and hovering references inside the preview never opens a second popup.
Done: Include `DT-…` IDs inside inline code, a fenced code block, a link, a legacy unprefixed ID, an unknown ID, a single-line subtask row, and a board card -> every one of those remains plain text without a chip or preview popup.
Done: Edit the current task without saving (and also edit inside a nested subtask or comment editor), then click a task chip -> pending nested edits flush, the unsaved-changes confirmation appears, cancelling keeps the current task and edits intact, and confirming opens the referenced task.
Done: Copy or save Markdown containing a displayed task chip, or edit the ID with the keyboard -> the underlying Markdown and clipboard preserve the exact plain `DT-…` text.
